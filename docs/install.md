# Installing PGSketch

The quick commands are in the [README](../README.md#install). This page has the rest: installing by hand, removing PGSketch, and where it keeps its files.

Every release is on the [releases page](https://github.com/PratikDev/pgsketch/releases), each file with its SHA-256, and [pgsketch.pages.dev/download](https://pgsketch.pages.dev/download/) lists every way to install the latest one. PGSketch needs a desktop session; there is no command-line interface.

| File                                | What it is                                   |
| ----------------------------------- | -------------------------------------------- |
| `pgsketch_<version>_amd64.deb`      | Installer for Debian-based Linux             |
| `pgsketch_<version>_x86_64.AppImage` | Single-file Linux build, no install needed  |
| `pgsketch_<version>_x64_setup.exe`  | Installer for Windows 10 and 11, x64         |
| `pgsketch_<version>_x64_portable.exe` | Single-file Windows build, no install needed |

All of them are built from the same code. They ship the [MIT license](../LICENSE) and the font's licence beside the program.

## Try it without installing

With Node.js 20 or later, on Linux or Windows x64:

```sh
npx pgsketch@latest
```

It downloads the latest release's single-file build (the AppImage on Linux, the portable `.exe` on Windows), checks its SHA-256, keeps it in your cache folder and starts it. Later runs start the cached copy until a new release comes out. Your saved connections and drafts go to the same place as an installed PGSketch's.

## Linux

The `.deb` is tested on Ubuntu 24.04 and Debian 12.

On Ubuntu, Debian and other x86_64 systems with apt, one command downloads the latest `.deb`, checks its SHA-256 and installs it. Run it again to upgrade, or set `PGSKETCH_VERSION=0.1.1` to install a given version.

```bash
curl -fsSL https://pgsketch.pages.dev/install.sh | sh
```

Or install it by hand:

1. Download `pgsketch_<version>_amd64.deb` from the [releases page](https://github.com/PratikDev/pgsketch/releases).
2. Install it from the folder you downloaded it to. Installing from your home folder works, and apt only notes that it downloaded the file as root.

```bash
sudo apt install ./pgsketch_0.1.1_amd64.deb
```

3. Open **pgsketch** from the applications menu, or run `pgsketch` in a terminal. If the menu shows a gear instead of the icon, your desktop is using an old icon cache: restart it (on Cinnamon, `Ctrl+Alt+Esc`) or log out and back in.

To remove it, run `sudo apt remove pgsketch`. Your saved connections and drafts stay in `~/.local/share/pgsketch/`; delete that folder to remove them too.

| What                               | Where                                 |
| ---------------------------------- | ------------------------------------- |
| Program                            | `/opt/pgsketch/`                      |
| Saved connections, drafts, layouts | `~/.local/share/pgsketch/pgsketch.db` |
| Log                                | `~/.local/state/pgsketch/main.log`    |

## Windows

The installer is for Windows 10 and 11, x64. It installs for your user only, so it needs no administrator rights.

In PowerShell, one command downloads the latest installer, checks its SHA-256 and installs it silently. Run it again to upgrade, or set `$env:PGSKETCH_VERSION = '0.1.1'` first to install a given version.

```powershell
irm https://pgsketch.pages.dev/install.ps1 | iex
```

Or install it by hand:

1. Download `pgsketch_<version>_x64_setup.exe` from the [releases page](https://github.com/PratikDev/pgsketch/releases).
2. Run it. The installer is not code-signed yet, so SmartScreen warns about it: click **More info**, then **Run anyway**. You can pick the install folder.
3. Open **pgsketch** from the Start menu.

To remove it, uninstall **pgsketch** from **Settings > Apps**. Like `apt remove`, this keeps your saved connections and drafts in `%LOCALAPPDATA%\pgsketch\`; delete that folder to remove them too.

| What                               | Where (default)                         |
| ---------------------------------- | --------------------------------------- |
| Program                            | `%LOCALAPPDATA%\Programs\pgsketch\`     |
| Saved connections, drafts, layouts | `%LOCALAPPDATA%\pgsketch\pgsketch.db`   |
| Log                                | `%LOCALAPPDATA%\pgsketch\logs\main.log` |
