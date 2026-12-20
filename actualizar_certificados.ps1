# actualizar_certificados.ps1
# Archivo solo ASCII a proposito: PowerShell 5.1 lee mal las tildes de un .ps1 sin BOM.
# Los textos con tildes viven en certificados.meta.json (UTF-8).
# Uso:  .\actualizar_certificados.ps1            (solo certificados publicos)
#       .\actualizar_certificados.ps1 -IncluirPrivados
param([switch]$IncluirPrivados)
$ErrorActionPreference = 'Stop'

$pdfDir   = Join-Path $PSScriptRoot 'certificados'
$metaFile = Join-Path $PSScriptRoot 'certificados.meta.json'
$outFile  = Join-Path $PSScriptRoot 'certificados.json'

if (-not (Test-Path -LiteralPath $pdfDir)) { Write-Error "No existe la carpeta: $pdfDir"; exit 1 }

function U([string]$s) { [regex]::Unescape($s) }
function Normalizar([string]$s) {
  ($s.Normalize([Text.NormalizationForm]::FormD) -replace '\p{Mn}', '').ToLower() -replace '[^a-z0-9]+', ' '
}

# Reglas de respaldo para PDFs que aun no estan en el meta (palabras completas, no pedazos)
$reglas = @(
  @{ cat = 'Finanzas';                   re = '(?<![a-z])(?:contab|finanz|presupuest|inversion|econom|tribut)' },
  @{ cat = (U 'Gesti\u00f3n');           re = '(?<![a-z])(?:erp\b|defontana|pos\b|gestion|proyecto|admin|liderazgo|excel|calidad)' },
  @{ cat = (U 'Tecnolog\u00eda');        re = '(?<![a-z])(?:python|ia\b|ai\b|datos|automat|n8n|software|codigo|programacion|agente|cloud)' },
  @{ cat = (U 'Marketing y dise\u00f1o'); re = '(?<![a-z])(?:marketing|canva|diseno|design|branding)' },
  @{ cat = 'Idiomas';                    re = '(?<![a-z])(?:ingles|english|italiano|idioma|frances)' }
)

# Datos curados a mano: tienen prioridad sobre cualquier deduccion
$meta = @{}
if (Test-Path -LiteralPath $metaFile) {
  $lista = Get-Content -LiteralPath $metaFile -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($m in @($lista)) { $meta[$m.archivo.Normalize()] = $m }
}

$items = @(); $sinMeta = @(); $privados = 0
foreach ($f in (Get-ChildItem -LiteralPath $pdfDir -Filter *.pdf | Sort-Object Name)) {
  $m = $meta[$f.Name.Normalize()]
  if ($m -and $m.publico -eq $false -and -not $IncluirPrivados) { $privados++; continue }

  if ($m) {
    $titulo = $m.titulo; $inst = $m.institucion; $cat = $m.categoria
    $res = $m.resumen;   $fecha = [string]$m.fecha
    $horas = if ($null -ne $m.horas) { [double]$m.horas } else { $null }
  } else {
    $sinMeta += $f.Name
    $titulo = ($f.BaseName -replace '[_]+', ' ').Trim()
    $inst = 'Por revisar'; $res = ''; $fecha = ''; $horas = $null
    $cat = 'General'; $n = Normalizar $f.BaseName
    foreach ($r in $reglas) { if ($n -match $r.re) { $cat = $r.cat; break } }
  }

  $items += [pscustomobject][ordered]@{
    titulo = $titulo; institucion = $inst; categoria = $cat
    resumen = $res; fecha = $fecha; horas = $horas
    archivo = "certificados/$($f.Name)"
  }
}

$salida = [ordered]@{
  version      = 2
  actualizado  = (Get-Date).ToString('s')
  certificados = @($items)
}
$json = ConvertTo-Json -InputObject $salida -Depth 5
[IO.File]::WriteAllText($outFile, $json, (New-Object Text.UTF8Encoding($false)))

Write-Host "Listo: $($items.Count) certificados publicos en certificados.json"
if ($privados)       { Write-Host "Omitidos por ser privados: $privados" }
foreach ($n in $sinMeta) { Write-Warning "PDF sin datos en certificados.meta.json (revisalo): $n" }
foreach ($k in $meta.Keys) {
  if (-not (Test-Path -LiteralPath (Join-Path $pdfDir $k))) { Write-Warning "Esta en el meta pero no existe el PDF: $k" }
}