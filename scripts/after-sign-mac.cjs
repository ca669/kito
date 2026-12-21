// Ad-hoc sign macOS app bundle with its real CFBundleIdentifier when no Developer ID cert is present.
// This ensures Info.plist is bound so macOS Notification Center accepts notifications from local builds.
const { execFileSync } = require('node:child_process')
const path = require('node:path')

exports.default = async function afterSign(context) {
  if (context.electronPlatformName !== 'darwin') return
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`)
  const appId = context.packager.config.appId || 'dev.kito.mail'
  try {
    const info = execFileSync('codesign', ['-dvv', appPath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    if (/TeamIdentifier=(?!not set)/.test(info)) return // already signed with a real certificate
  } catch {
    /* unsigned or linker-signed: fall through to ad-hoc sign */
  }
  console.log(`  • ad-hoc signing  app=${appPath} identifier=${appId}`)
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', '--identifier', appId, appPath], { stdio: 'inherit' })
}
