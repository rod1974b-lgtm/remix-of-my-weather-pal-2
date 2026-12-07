#!/usr/bin/env pwsh
<#
.SYNOPSIS
    My Weather Pal — Pre-Deploy Verification Script (Cross-platform PowerShell)
.DESCRIPTION
    Runs the full pre-deploy checklist automatically on Windows, macOS, or Linux.
    Usage: ./predeploy.ps1  (or right-click → "Run with PowerShell" on Windows)
.EXIT CODES
    0 = success, 1 = failure
#>

$ErrorActionPreference = "Stop"

# Colors
$Green   = [ConsoleColor]::Green
$Red     = [ConsoleColor]::Red
$Yellow  = [ConsoleColor]::Yellow
$Cyan    = [ConsoleColor]::Cyan
$Gray    = [ConsoleColor]::DarkGray
$White   = [ConsoleColor]::White

function Write-Header($msg) {
    Write-Host "`n================================================================================" -ForegroundColor $Cyan
    Write-Host " $msg" -ForegroundColor $Cyan
    Write-Host "================================================================================`n" -ForegroundColor $Cyan
}

function Write-Step($num, $total, $msg) {
    Write-Host "[$num/$total] $msg" -ForegroundColor $Yellow
}

function Write-Ok($msg) {
    Write-Host "  ✓ $msg" -ForegroundColor $Green
}

function Write-Error($msg) {
    Write-Host "  ✗ ERROR: $msg" -ForegroundColor $Red
}

function Write-Warn($msg) {
    Write-Host "  ⚠ WARNING: $msg" -ForegroundColor $Yellow
}

function Invoke-Cmd($cmd, $description) {
    Write-Host "  > $cmd" -ForegroundColor $Gray
    try {
        & $cmd
        if ($LASTEXITCODE -ne 0) { throw "Exit code $LASTEXITCODE" }
        Write-Ok "$description"
        return $true
    } catch {
        Write-Error "$description failed: $_"
        return $false
    }
}

# =============================================================================
# MAIN
# =============================================================================
Write-Header "My Weather Pal — Pre-Deploy Verification"

if (-not (Test-Path "package.json")) {
    Write-Error "package.json not found. Run from project root."
    exit 1
}
Write-Ok "package.json found"
Write-Host ""

# 1. Clean install
Write-Step 1 7 "Clean installing dependencies (npm ci)..."
if (-not (Invoke-Cmd "npm ci --legacy-peer-deps" "Install dependencies")) { exit 1 }

# 2. TypeScript
Write-Step 2 7 "TypeScript strict type-check (tsc --noEmit)..."
if (-not (Invoke-Cmd "npx tsc --noEmit" "TypeScript type-check")) { exit 1 }

# 3. Lint
Write-Step 3 7 "ESLint + Prettier..."
if (-not (Invoke-Cmd "npm run lint" "Lint & format")) { exit 1 }

# 4. Unit tests
Write-Step 4 7 "Unit tests (vitest run)..."
if (-not (Invoke-Cmd "npm run test:run" "Unit tests")) { exit 1 }

# 5. Production build
Write-Step 5 7 "Production build (vite build)..."
if (-not (Invoke-Cmd "npm run build" "Production build")) { exit 1 }

# 6. Bundle analysis (optional)
Write-Step 6 7 "Bundle analysis (ANALYZE=true npm run build)..."
$env:ANALYZE = "true"
if (-not (Invoke-Cmd "npm run build" "Bundle analysis")) {
    Write-Warn "Bundle analysis failed (non-blocking). Check manually with: `$env:ANALYZE='true'; npm run build`"
}

# 7. Preview hint
Write-Step 7 7 "Verifying build output..."
if (Test-Path "dist/index.html") {
    Write-Ok "Build output exists at dist/"
} else {
    Write-Error "dist/index.html not found after build"
    exit 1
}

# Success
Write-Header "ALL CHECKS PASSED ✓"
Write-Host "`nReady for production deployment.`n" -ForegroundColor $Green
Write-Host "Next steps:"
Write-Host "  1. Review dist/stats.html for bundle size"
Write-Host "  2. Run 'npm run preview' to test production build locally"
Write-Host "  3. Deploy dist/ to your hosting platform`n"

exit 0