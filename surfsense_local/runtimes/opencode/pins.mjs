// Everything the agent's runtime is made from, pinned by version and sha256.
// opencode ships often and its server API is unversioned, so the backend speaks
// exactly this release (docs/architecture/packaging.md).

export const VERSION = "2.2.5"
// The release opencode itself downloads when `rg` is missing; shipped so it never does.
export const RIPGREP_VERSION = "15.1.0"

// 2.x is published on npm only: one package per platform, holding the executable alone.
const OPENCODE = "https://registry.npmjs.org/@opencode"
const RIPGREP = `https://github.com/BurntSushi/ripgrep/releases/download/${RIPGREP_VERSION}`

// The packages carry the executable alone, so the licence comes from the tag.
export const OPENCODE_LICENCE = {
  url: `https://raw.githubusercontent.com/anomalyco/opencode/v${VERSION}/LICENSE`,
  sha256: "625f0f619133f89bbbb2abe37369613dfa1885eba1e50d02170deb62bb42cb6b", // pragma: allowlist secret
}

// x64 takes opencode's `-baseline` build, compiled with `avx2: false`, so a CPU
// without AVX2 runs it; Linux's needs glibc 2.30 or later. ripgrep's x64 Linux build is
// static (musl), so it needs no glibc; 15.1.0 publishes arm64 Linux for glibc only.
export const HOSTS = {
  "darwin-arm64": {
    opencode: {
      url: `${OPENCODE}/cli-darwin-arm64/-/cli-darwin-arm64-${VERSION}.tgz`,
      sha256: "dfd827de3281b4c3ca2b0bfc8f4beb103fa660c419d148a1a515c4344f9e9c02", // pragma: allowlist secret
    },
    ripgrep: {
      url: `${RIPGREP}/ripgrep-${RIPGREP_VERSION}-aarch64-apple-darwin.tar.gz`,
      sha256: "378e973289176ca0c6054054ee7f631a065874a352bf43f0fa60ef079b6ba715", // pragma: allowlist secret
    },
  },
  "linux-x64": {
    opencode: {
      url: `${OPENCODE}/cli-linux-x64-baseline/-/cli-linux-x64-baseline-${VERSION}.tgz`,
      sha256: "873856acbaa71c5ed8df6433e312dfa0c82a86e2cddfb9d80f0a31123a917a08", // pragma: allowlist secret
    },
    ripgrep: {
      url: `${RIPGREP}/ripgrep-${RIPGREP_VERSION}-x86_64-unknown-linux-musl.tar.gz`,
      sha256: "1c9297be4a084eea7ecaedf93eb03d058d6faae29bbc57ecdaf5063921491599", // pragma: allowlist secret
    },
  },
  // The Docker image on an arm64 host; the desktop ships no Linux arm64 build.
  "linux-arm64": {
    opencode: {
      url: `${OPENCODE}/cli-linux-arm64/-/cli-linux-arm64-${VERSION}.tgz`,
      sha256: "d54e3a96d9e32b6ff127836925ed9a393254d0e71e0df7eb8cca2aa962c9bdf1", // pragma: allowlist secret
    },
    ripgrep: {
      url: `${RIPGREP}/ripgrep-${RIPGREP_VERSION}-aarch64-unknown-linux-gnu.tar.gz`,
      sha256: "2b661c6ef508e902f388e9098d9c4c5aca72c87b55922d94abdba830b4dc885e", // pragma: allowlist secret
    },
  },
  "win32-x64": {
    opencode: {
      url: `${OPENCODE}/cli-windows-x64-baseline/-/cli-windows-x64-baseline-${VERSION}.tgz`,
      sha256: "2468c9fafad44e0454767410b5503cef361269a76e537496e5e9159e1b2385f4", // pragma: allowlist secret
    },
    ripgrep: {
      url: `${RIPGREP}/ripgrep-${RIPGREP_VERSION}-x86_64-pc-windows-msvc.zip`,
      sha256: "124510b94b6baa3380d051fdf4650eaa80a302c876d611e9dba0b2e18d87493a", // pragma: allowlist secret
    },
  },
}
