$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Test-Path -LiteralPath '.\dist\index.html')) { throw 'Execute pnpm install --frozen-lockfile e pnpm build primeiro.' }
$node = Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
if (-not $node) {
  $pacote = Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | Select-Object -First 1
  if ($pacote) { $node = Join-Path $pacote.InstallLocation 'dependencies\node\bin\node.exe' }
}
if (-not $node -or -not (Test-Path -LiteralPath $node)) { throw 'Instale Node.js 24 LTS ou execute pelo terminal do Codex.' }
Write-Output 'Abra http://127.0.0.1:4173/ no Brave. Para parar o servidor use Ctrl+C.'
& $node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort
