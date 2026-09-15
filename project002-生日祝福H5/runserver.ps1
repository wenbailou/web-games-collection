$port = 3002
$rootDir = [System.IO.Directory]::GetParent($MyInvocation.MyCommand.Path).FullName
Add-Type -AssemblyName System.Web
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Prefixes.Add("http://127.0.0.1:$port/")
$listener.Start()
Write-Host "Server running at http://localhost:$port" -ForegroundColor Green
try {
    while ($listener.IsListening) {
        $ctx = $listener.GetContext()
        $req = $ctx.Request
        $resp = $ctx.Response
        $rawPath = $req.Url.LocalPath
        $path = [System.Web.HttpUtility]::UrlDecode($rawPath)
        if ($path -eq '/' -or $path -eq '') { $path = '/admin.html' }
        $safePath = $path.TrimStart('/', '\')
        $filePath = Join-Path $rootDir $safePath
        try {
            if ([System.IO.File]::Exists($filePath)) {
                $ext = [System.IO.Path]::GetExtension($filePath).ToLower()
                $mime = 'application/octet-stream'
                switch ($ext) {
                    '.html' { $mime = 'text/html; charset=utf-8' }
                    '.htm'  { $mime = 'text/html; charset=utf-8' }
                    '.css'  { $mime = 'text/css; charset=utf-8' }
                    '.js'   { $mime = 'application/javascript; charset=utf-8' }
                    '.json' { $mime = 'application/json; charset=utf-8' }
                    '.png'  { $mime = 'image/png' }
                    '.jpg'  { $mime = 'image/jpeg' }
                    '.jpeg' { $mime = 'image/jpeg' }
                    '.gif'  { $mime = 'image/gif' }
                    '.svg'  { $mime = 'image/svg+xml' }
                    '.ico'  { $mime = 'image/x-icon' }
                    '.md'   { $mime = 'text/markdown; charset=utf-8' }
                    '.txt'  { $mime = 'text/plain; charset=utf-8' }
                    '.woff' { $mime = 'font/woff' }
                    '.woff2' { $mime = 'font/woff2' }
                    '.ttf'  { $mime = 'font/ttf' }
                }
                $resp.ContentType = $mime
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                $resp.ContentLength64 = $bytes.Length
                $resp.OutputStream.Write($bytes, 0, $bytes.Length)
                Write-Host "  OK: $rawPath ($($bytes.Length) bytes)"
            } else {
                $resp.StatusCode = 404
                $msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $filePath")
                $resp.ContentType = 'text/plain; charset=utf-8'
                $resp.ContentLength64 = $msg.Length
                $resp.OutputStream.Write($msg, 0, $msg.Length)
                Write-Host "  404: $filePath"
            }
        } catch {
            $resp.StatusCode = 500
            $msg = [System.Text.Encoding]::UTF8.GetBytes("500 Error: $_")
            $resp.ContentLength64 = $msg.Length
            $resp.OutputStream.Write($msg, 0, $msg.Length)
            Write-Host "  500: $_"
        }
        $resp.Close()
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
