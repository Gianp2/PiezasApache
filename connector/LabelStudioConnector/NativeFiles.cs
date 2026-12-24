public static class NativeFiles
{
    public const long MaxBytes = 100L * 1024 * 1024;
    public static bool IsSolidWorks(string name) =>
        new[] { ".sldprt", ".sldasm", ".slddrw" }.Contains(Path.GetExtension(name).ToLowerInvariant());
    public static string SafeName(string name)
    {
        // Reject paths, device names, ADS, and ambiguous Windows filenames.
        if (name != Path.GetFileName(name) || name.Contains('\\') || name.Contains('/') ||
            name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
            name.EndsWith(' ') || name.EndsWith('.') ||
            System.Text.RegularExpressions.Regex.IsMatch(name, @"^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])\.", System.Text.RegularExpressions.RegexOptions.IgnoreCase) ||
            !IsSolidWorks(name))
            throw new InvalidDataException("Nombre de archivo o referencia SolidWorks inválido.");
        return name;
    }
    public static string? FindOda()
    {
        var configured = Environment.GetEnvironmentVariable("ODA_CONVERTER_PATH");
        if (!string.IsNullOrWhiteSpace(configured) && File.Exists(configured)) return configured;
        foreach(var root in new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86)})
        {
            if (string.IsNullOrEmpty(root)) continue;
            foreach(var vendor in new[]{"ODA","Open Design Alliance"})
            {
                var folder = Path.Combine(root,vendor);
                if (!Directory.Exists(folder)) continue;
                try {
                    var path=Directory.EnumerateFiles(folder,"ODAFileConverter.exe",SearchOption.AllDirectories).FirstOrDefault();
                    if(path != null) return path;
                } catch { }
            }
        }
        return null;
    }
}
