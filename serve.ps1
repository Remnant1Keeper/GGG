$ErrorActionPreference = 'Stop'
$root = (Resolve-Path $PSScriptRoot).Path.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$listener.Start()
$port = $listener.LocalEndpoint.Port
$address = "http://127.0.0.1:$port/"

$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.mjs' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'
  '.jpeg' = 'image/jpeg'; '.woff2' = 'font/woff2'; '.ico' = 'image/x-icon'
  '.txt' = 'text/plain; charset=utf-8'
}

Write-Host ''
Write-Host ' FLOWCHART BUILDER — THEORY LESSON' -ForegroundColor Cyan
Write-Host " Локальный адрес: $address" -ForegroundColor Green
Write-Host ' Сервер работает, пока открыто это окно.' -ForegroundColor Gray
Write-Host ' Для остановки нажми Ctrl+C.' -ForegroundColor Gray
Write-Host ''
Start-Process ($address + 'index.html')

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      while ($null -ne ($line = $reader.ReadLine()) -and $line -ne '') { }
      $status = '200 OK'
      $contentType = 'text/plain; charset=utf-8'
      $body = [System.Text.Encoding]::UTF8.GetBytes('404 — Файл не найден')

      if ($requestLine -match '^GET\s+([^\s]+)\s+HTTP/') {
        $urlPath = ($matches[1] -split '\?', 2)[0]
        $relative = [Uri]::UnescapeDataString($urlPath.TrimStart('/').Replace('/', [IO.Path]::DirectorySeparatorChar))
        if ([string]::IsNullOrWhiteSpace($relative)) { $relative = 'index.html' }
        $candidate = [IO.Path]::GetFullPath((Join-Path $root $relative))
        if ($candidate.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $candidate -PathType Leaf)) {
          $ext = [IO.Path]::GetExtension($candidate).ToLowerInvariant()
          if ($types.ContainsKey($ext)) { $contentType = $types[$ext] } else { $contentType = 'application/octet-stream' }
          $body = [IO.File]::ReadAllBytes($candidate)
        } else { $status = '404 Not Found' }
      } else { $status = '405 Method Not Allowed' }

      $header = "HTTP/1.1 $status`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nConnection: close`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`n`r`n"
      $headBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
      $stream.Write($headBytes, 0, $headBytes.Length)
      if ($body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
      $stream.Flush()
      $reader.Dispose()
      $stream.Dispose()
    } catch {
      # Закрываем отдельное соединение, не останавливая весь локальный сервер.
    } finally {
      $client.Close()
    }
  }
} finally {
  $listener.Stop()
}
