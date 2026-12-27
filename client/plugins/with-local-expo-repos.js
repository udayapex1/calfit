// Expo's prebuilt modules ship inside node_modules (local-maven-repo), but autolinking adds those folders after
// Maven Central, so Gradle asks Maven Central first. When Maven Central rate-limits the build machine (HTTP 429)
// the build fails instead of falling through. These groups never come from Maven Central, so do not ask it.
const { withProjectBuildGradle } = require('expo/config-plugins')

const MARK = '// calfit: expo modules come from node_modules'
const BLOCK = `
${MARK}
allprojects {
  repositories.configureEach { repo ->
    if (repo instanceof MavenArtifactRepository && repo.url.toString().startsWith('https://repo.maven.apache.org')) {
      repo.content {
        excludeGroup 'host.exp.exponent'
        excludeGroupByRegex 'expo\\\\.modules\\\\..*'
      }
    }
  }
}
`

module.exports = (config) =>
  withProjectBuildGradle(config, (c) => {
    if (c.modResults.language === 'groovy' && !c.modResults.contents.includes(MARK)) c.modResults.contents += BLOCK
    return c
  })
