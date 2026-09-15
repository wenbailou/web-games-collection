using System;
using System.IO;
using System.Net;
using System.Text;
using System.Collections.Generic;

class SimpleServer
{
    static void Main(string[] args)
    {
        string rootDir = Directory.GetCurrentDirectory();
        int port = 5173;

        HttpListener listener = new HttpListener();
        listener.Prefixes.Add("http://localhost:" + port + "/");
        listener.Prefixes.Add("http://127.0.0.1:" + port + "/");
        listener.Start();

        Console.WriteLine("Server running at http://localhost:" + port);
        Console.WriteLine("Root directory: " + rootDir);
        Console.WriteLine("Press Ctrl+C to stop...");

        Dictionary<string, string> mimeMap = new Dictionary<string, string>
        {
            { ".html", "text/html; charset=utf-8" },
            { ".htm", "text/html; charset=utf-8" },
            { ".css", "text/css; charset=utf-8" },
            { ".js", "application/javascript; charset=utf-8" },
            { ".png", "image/png" },
            { ".jpg", "image/jpeg" },
            { ".jpeg", "image/jpeg" },
            { ".gif", "image/gif" },
            { ".svg", "image/svg+xml" },
            { ".ico", "image/x-icon" },
            { ".json", "application/json; charset=utf-8" },
            { ".md", "text/markdown; charset=utf-8" },
            { ".txt", "text/plain; charset=utf-8" },
            { ".woff", "font/woff" },
            { ".woff2", "font/woff2" },
            { ".ttf", "font/ttf" }
        };

        while (true)
        {
            HttpListenerContext ctx = listener.GetContext();
            HttpListenerRequest req = ctx.Request;
            HttpListenerResponse resp = ctx.Response;

            string path = Uri.UnescapeDataString(req.Url.LocalPath);
            if (path == "/" || path == "") path = "/admin.html";

            string filePath = Path.Combine(rootDir, path.TrimStart('/', '\\'));
            Console.WriteLine("[" + DateTime.Now.ToString("HH:mm:ss") + "] " + req.HttpMethod + " " + path + " -> " + filePath);

            if (File.Exists(filePath))
            {
                string ext = Path.GetExtension(filePath).ToLower();
                string mime = mimeMap.ContainsKey(ext) ? mimeMap[ext] : "application/octet-stream";
                resp.ContentType = mime;

                byte[] buffer = File.ReadAllBytes(filePath);
                resp.ContentLength64 = buffer.Length;
                resp.OutputStream.Write(buffer, 0, buffer.Length);
            }
            else
            {
                resp.StatusCode = 404;
                byte[] notFound = Encoding.UTF8.GetBytes("404 Not Found: " + path);
                resp.ContentType = "text/plain; charset=utf-8";
                resp.ContentLength64 = notFound.Length;
                resp.OutputStream.Write(notFound, 0, notFound.Length);
            }
            resp.Close();
        }
    }
}
