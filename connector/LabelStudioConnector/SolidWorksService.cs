using System.Runtime.InteropServices;

public sealed record NativeExport(byte[]? Data, string? MimeType, string[] Warnings, string? Error);
public sealed class SolidWorksService
{
    private static readonly SemaphoreSlim ConversionLock = new(1, 1);
    private const long MaxBytes = 100L * 1024 * 1024;

    public bool IsInstalled()
    {
        if (!OperatingSystem.IsWindows()) return false;
        try { return Type.GetTypeFromProgID("SldWorks.Application") != null; }
        catch { return false; }
    }

    public object GetCapabilities() => new {
        installed = IsInstalled(), integration = "COM local (STA)",
        conversionReady = IsInstalled(), supportedInput = new[] { ".SLDPRT", ".SLDASM", ".SLDDRW" },
        output = "STEP (modelos), PDF (dibujos), PNG (alternativa)",
        note = "Requiere una versión de SolidWorks compatible con el documento y sus referencias."
    };
    public string GetStatus() => IsInstalled() ? "SolidWorks registrado en Windows" : "SolidWorks no disponible";

    public async Task<NativeExport> ExportAsync(string sourcePath, bool preferRaster = false)
    {
        if (!await ConversionLock.WaitAsync(0))
            return new(null, null, [], "Ya hay una conversión en curso. Esperá a que SolidWorks termine y reintentá.");
        var completion = new TaskCompletionSource<NativeExport>(TaskCreationOptions.RunContinuationsAsynchronously);
        var thread = new Thread(() => {
            object? swApp = null, model = null, previous = null;
            string? previousDirectory = null;
            bool ownsDocument = false;
            NativeExport result;
            try
            {
                string extension = Path.GetExtension(sourcePath).ToLowerInvariant();
                int docType = extension switch { ".sldprt" => 1, ".sldasm" => 2, ".slddrw" => 3, _ => throw new InvalidOperationException("Formato SolidWorks no admitido.") };
                string directory = Path.GetDirectoryName(sourcePath)!;
                var progId = Type.GetTypeFromProgID("SldWorks.Application");
                if (progId is null) throw new InvalidOperationException("SolidWorks no está instalado o registrado en Windows.");
                swApp = Activator.CreateInstance(progId);
                if (swApp is null) throw new InvalidOperationException("No se pudo iniciar SolidWorks.");
                dynamic sw = swApp;
                // Do not close a document already opened in the operator's session.
                try { previous = sw.ActiveDoc; previousDirectory = sw.GetCurrentWorkingDirectory(); sw.SetCurrentWorkingDirectory(directory); } catch { }
                int errors = 0, warnings = 0;
                // Silent + ReadOnly; explicitly override lightweight mode for assemblies.
                model = sw.OpenDoc6(sourcePath, docType, docType == 2 ? 67 : 3, "", ref errors, ref warnings);
                if (model is null)
                    throw new InvalidOperationException($"SolidWorks no pudo abrir el archivo (error {errors}, aviso {warnings}). Comprobá la versión, las referencias y que el archivo descargado sea completo.");
                dynamic doc = model;
                ownsDocument = string.Equals(Path.GetFullPath((string)doc.GetPathName()), Path.GetFullPath(sourcePath), StringComparison.OrdinalIgnoreCase);
                if (!ownsDocument) throw new InvalidOperationException("Hay un documento del mismo nombre abierto. Cerralo en SolidWorks y reintentá.");
                if (errors != 0)
                    throw new InvalidOperationException($"SolidWorks informó un error de apertura ({errors}, aviso {warnings}). Incluí las referencias o abrí el archivo directamente para revisar el problema.");
                var messages = new List<string>();
                if (warnings != 0) messages.Add($"SolidWorks informó un aviso de apertura ({warnings}). Revisá las configuraciones y la vista resultante.");
                if (docType == 2)
                {
                    // For assemblies, reject unresolved non-suppressed components rather than print incomplete geometry.
                    object? components = doc.GetComponents(false);
                    if (components is Array array)
                        foreach (var component in array)
                        {
                            if (component is null) continue;
                            try {
                                dynamic c = component;
                                if (!(bool)c.IsSuppressed() && c.GetModelDoc2() is null)
                                    throw new InvalidOperationException("El ensamblaje tiene componentes sin resolver. Adjuntá las piezas y subensamblajes de referencia.");
                            } finally { if (Marshal.IsComObject(component)) Marshal.ReleaseComObject(component); }
                        }
                }
                if (docType == 3 && warnings != 0)
                    messages.Add("El dibujo puede contener referencias faltantes o vistas desactualizadas. Confirmá que todas las vistas correspondan a la pieza.");
                int activationError = 0;
                sw.ActivateDoc3((string)doc.GetTitle(), false, 0, ref activationError);
                object? active = sw.ActiveDoc;
                if (active is null || !string.Equals((string)((dynamic)active).GetPathName(),sourcePath,StringComparison.OrdinalIgnoreCase))
                    throw new InvalidOperationException($"No se pudo activar el documento para exportar ({activationError}).");
                doc.ClearSelection2(true);

                // The native model is converted to a neutral CAD file; drawings preserve pages.
                // Save as copy (2) + silent (1), never replace the input document.
                string preferredExtension = docType == 3 ? ".pdf" : ".step";
                object? exportData = null;
                if (docType == 3) {
                    try {
                        dynamic pdfData = sw.GetExportFileData(1); // swExportPdfData
                        if (pdfData is not null && pdfData.SetSheets(1, null)) {
                            pdfData.ViewPdfAfterSaving = false;
                            exportData = pdfData;
                        }
                    } catch { }
                    if (exportData is null) messages.Add("No se pudieron seleccionar todas las hojas automáticamente. Confirmá las páginas exportadas.");
                }
                string detail = "vista de imagen solicitada";
                var primary = preferRaster ? null : TrySave(model, directory, preferredExtension, exportData, out detail);
                if (primary != null)
                    result = new(primary, docType == 3 ? "application/pdf" : "application/step", messages.ToArray(), null);
                else
                {
                    if (docType != 3) doc.ShowNamedView2("*Isometric", 7);
                    doc.ViewZoomtofit2();
                    var png = TrySave(model, directory, ".png", null, out string pngDetail);
                    if (png == null) throw new InvalidOperationException($"SolidWorks abrió el archivo pero no pudo exportarlo ({detail}; {pngDetail}). Revisá la licencia, los permisos y la versión.");
                    messages.Add(preferRaster ? "Vista PNG real de SolidWorks. Revisá el contraste y el recorte." : "La exportación CAD principal no estuvo disponible. Se utilizó una vista PNG real de SolidWorks; revisá el contraste y el recorte.");
                    result = new(png, "image/png", messages.ToArray(), null);
                }
            }
            catch (Exception ex) { result = new(null, null, [], ex.Message); }
            finally
            {
                try {
                    if (swApp is not null) {
                        dynamic sw = swApp;
                        if (ownsDocument && model is not null) sw.CloseDoc((string)((dynamic)model).GetTitle());
                        if (!string.IsNullOrEmpty(previousDirectory)) sw.SetCurrentWorkingDirectory(previousDirectory);
                        if (previous is not null) try { int err=0; sw.ActivateDoc3((string)((dynamic)previous).GetTitle(),false,0,ref err); } catch { }
                    }
                } catch { }
                try { if (model is not null && Marshal.IsComObject(model)) Marshal.ReleaseComObject(model); } catch { }
                try { if (swApp is not null && Marshal.IsComObject(swApp)) Marshal.ReleaseComObject(swApp); } catch { }
                ConversionLock.Release();
            }
            completion.TrySetResult(result);
        });
        try {
            thread.IsBackground = true;
            thread.SetApartmentState(ApartmentState.STA);
            thread.Start();
        } catch { ConversionLock.Release(); throw; }
        // The HTTP layer can time out, but the lock stays held until the STA actually finishes.
        return await completion.Task;
    }

    private static byte[]? TrySave(object model, string directory, string extension, object? exportData, out string detail)
    {
        var target = Path.Combine(directory, "export-" + Guid.NewGuid().ToString("N") + extension);
        int errors = 0, warnings = 0;
        try {
            dynamic doc = model;
            bool saved = doc.Extension.SaveAs(target, 0, 3, exportData, ref errors, ref warnings);
            detail = $"{extension}: error {errors}, aviso {warnings}";
            if (!saved || errors != 0 || !File.Exists(target)) return null;
            var info = new FileInfo(target);
            if (info.Length < 16 || info.Length > MaxBytes) { detail += " (tamaño de exportación inválido)"; return null; }
            return File.ReadAllBytes(target);
        } catch (Exception ex) { detail = $"{extension}: {ex.Message}"; return null; }
    }
}
