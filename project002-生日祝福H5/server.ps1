$port = 5173
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Prefixes.Add("http://127.0.0.1:$port/")
$listener.Start()
Write-Host "Server started at http://localhost:$port" -ForegroundColor Green
Write-Host 'Press Ctrl+C to stop' -ForegroundColor Yellow

while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $resp = $ctx.Response
    $path = [System.Web.HttpUtility]::UrlDecode($req.Url.LocalPath)
    if ($path -eq '/' -or $path -eq '') { $path = '/admin.html' }
    $file = Join-Path 'd:\ai\生日祝福H5' $path.TrimStart('/\')
    if (Test-Path $file) {
        $ext = [System.IO.Path]::GetExtension($file).ToLower()
        $mimeMap = @{
            '.html' = 'text/html; charset=utf-8'
            '.htm' = 'text/html; charset=utf-8'
            '.css' = 'text/css; charset=utf-8'
            '.js' = 'application/javascript; charset=utf-8'
            '.png' = 'image/png'
            '.jpg' = 'image/jpeg'
            '.jpeg' = 'image/jpeg'
            '.gif' = 'image/gif'
            '.svg' = 'image/svg+xml'
            '.ico' = 'image/x-icon'
            '.json' = 'application/json; charset=utf-8'
            '.md' = 'text/markdown; charset=utf-8'
            '.txt' = 'text/plain; charset=utf-8'
            '.woff' = 'font/woff'
            '.woff2' = 'font/woff2'
            '.ttf' = 'font/ttf'
        }
        $resp.ContentType = $mimeMap[$ext]
        if (-not $resp.ContentType) { $resp.ContentType = 'application/octet-stream' }
        try {
            $bytes = [System.IO.File]::ReadAllBytes($file)
            $resp.ContentLength64 = $bytes.Length
            $resp.OutputStream.Write($bytes, 0, $bytes.Length)
        } catch {
            $resp.StatusCode = 500
        }
    } else {
        $resp.StatusCode = 404
    }
    $resp.Close()
}
$listener.Stop()
