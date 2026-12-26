Add-Type -AssemblyName System.Drawing

$sourceRoot = Join-Path $PSScriptRoot '..\assets\images\portfolio'
$targetRoot = Join-Path $PSScriptRoot '..\assets\images\portfolio-thumbnails'
$supportedExtensions = @('.png', '.jpg', '.jpeg', '.jfif', '.webp', '.gif', '.avif')
$maxSize = 640
$jpegQuality = 78L
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq 'image/jpeg' }
$encoderParameters = [System.Drawing.Imaging.EncoderParameters]::new(1)
$encoderParameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new(
    [System.Drawing.Imaging.Encoder]::Quality,
    $jpegQuality
)

Get-ChildItem -LiteralPath $sourceRoot -Recurse -File |
    Where-Object { $supportedExtensions -contains $_.Extension.ToLowerInvariant() } |
    ForEach-Object {
        $relativePath = $_.FullName.Substring($sourceRoot.Length + 1)
        $targetPath = Join-Path $targetRoot ($_.BaseName + '.jpg')

        if ((Test-Path -LiteralPath $targetPath) -and
            (Get-Item -LiteralPath $targetPath).LastWriteTimeUtc -ge $_.LastWriteTimeUtc) {
            return
        }

        New-Item -ItemType Directory -Path $targetRoot -Force | Out-Null
        $sourceImage = $null
        $thumbnail = $null
        $graphics = $null

        try {
            $sourceImage = [System.Drawing.Image]::FromFile($_.FullName)
            $scale = [Math]::Min($maxSize / $sourceImage.Width, $maxSize / $sourceImage.Height)
            $width = [Math]::Max(1, [int][Math]::Round($sourceImage.Width * $scale))
            $height = [Math]::Max(1, [int][Math]::Round($sourceImage.Height * $scale))
            $thumbnail = [System.Drawing.Bitmap]::new($width, $height)
            $graphics = [System.Drawing.Graphics]::FromImage($thumbnail)
            $graphics.Clear([System.Drawing.Color]::FromArgb(17, 17, 17))
            $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
            $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
            $graphics.DrawImage($sourceImage, 0, 0, $width, $height)
            $thumbnail.Save($targetPath, $jpegCodec, $encoderParameters)
        } catch {
            Write-Warning "Could not create thumbnail for $relativePath`: $($_.Exception.Message)"
        } finally {
            if ($graphics) { $graphics.Dispose() }
            if ($thumbnail) { $thumbnail.Dispose() }
            if ($sourceImage) { $sourceImage.Dispose() }
        }
    }

$encoderParameters.Dispose()
