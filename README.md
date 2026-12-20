![image](https://github.com/user-attachments/assets/1660b438-e1e1-4b68-afa7-33af4b101b88)

# 💟 AWA Megumin's Alien Center (MeguScript)

A browser extension that puts everything you check on AWA (Alienware Arena) in one sci-fi HUD: daily quests, ARP, artifacts, events, Battle Pass and giveaways.

<img width="2400" height="1350" alt="amc-banner" src="https://github.com/user-attachments/assets/f0431647-41bd-450b-8fcc-182bc3ad8935" />

## 📸 Screenshots

<table>
  <tr>
    <td><img src="https://github.com/user-attachments/assets/466be980-02de-4dbd-8f46-9d4f5751afe1" alt="Daily progress"></td>
    <td><img src="https://github.com/user-attachments/assets/3861a97d-c849-40fd-891e-275b8395b33c" alt="Daily HUD"></td>
  </tr>
  <tr>
    <td><img src="https://github.com/user-attachments/assets/7921f42a-17e1-401a-8001-68b6eba312d9" alt="Artifact Swap Plan"></td>
    <td><img src="https://github.com/user-attachments/assets/a7018834-21f9-4428-aa43-c25e682d3775" alt="Artifact picker"></td>
  </tr>
  <tr>
    <td><img src="https://github.com/user-attachments/assets/f9873ef2-e80e-46ee-9a17-d1a7054dd7d2" alt="Community GA, all regions"></td>
    <td><img src="https://github.com/user-attachments/assets/2a9d6ee4-9618-4a4e-be7d-006a9c34f583" alt="Artifact bonuses"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="https://github.com/user-attachments/assets/4a381c28-9eb7-4518-b342-af9ff2c53bce" alt="Light or Dark" width="50%"></td>
  </tr>
</table>

**Firefox · Chrome · Edge · Brave · Opera**｜Available in English, Español, Português, 日本語, 繁體中文 and Français.

## ✨ Features

### 🛸 Widget & Daily HUD
- **Collapsible widget** on every AWA page showing your **current Tier, ARP and Lifetime ARP**.
- **Daily HUD** in the minimized bar: Quests, Time on Site, Twitch, Steam, Game Vault, Artifact and Battle Pass at a glance.
- **Reminder strip** under the minimized bar for Steam quests, Game Vault discounts and planned artifact swaps.
- **Light / Dark theme**, font choices, sizes from 12px to 22px, and a Compact bar option.

### 💎 Artifacts
- **Equipped artifacts** with cooldown status, a **Reset Timer** button, and FAQ for common Artifact/Fragment issues.
- **Bonus totals** from your artifacts, including **active set perks**.
- **Swap Plan**: plan the next 7 days of swaps per slot with a searchable picker that shows every artifact's effect, spot active sets, get optional reminders, and share your plan to Discord as text or an image.

### 📅 Events & Progress
- **Details tab** with every **on-going event, task and progress** you need to check.
- **Battle Pass** tab with Battle Tokens, Milestones, rewards and season countdown.
- **Tier info** and **Achievements** without bookmarks or the Web Archive.

### 🎁 Giveaways
- **ARP Log, Game Vault, Community GA and GA** all in one place.
- **Community GA from every AWA region**, tagged by region, with BID / RAFFLE type and end times.

### 🔄 Updates
- **Update window** with the full changelog whenever a new version is out.
- **Firefox** updates by itself; **Chromium on Windows** updates with one click.

## 📦 Install

### Firefox
Install from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/awa-megumin-s-alien-center). Updates arrive automatically.

### Chrome / Edge / Brave / Opera (Windows)
1. Download `AMC-vX.Y.Z.zip` from the [latest release](https://github.com/MeguminShiro/awa-megumin-alien-center/releases/latest) and extract it.
2. Open the extracted `updater` folder and double-click **`AMC-Setup.bat`**, then choose where AMC should live.
3. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`), turn on **Developer mode**, click **Load unpacked** and select the folder the setup created. Its path is already copied for you.
4. Done. Keep **Developer mode** on and don't move or delete that folder.

> **Coming from v2.0.0?** Do the steps above once, then remove the old version from `chrome://extensions` so you don't get two widgets. Your settings are kept.

### Chromium on Mac / Linux
Extract the zip into a folder you'll keep, turn on **Developer mode** and click **Load unpacked**. To update, replace the files in that folder with the new release and click the reload button on AMC in `chrome://extensions`.

### Chromium one-click update
When AMC shows a new version, click **Update now**. Your browser asks once whether to open *AMC Updater*: tick **Always allow**, then confirm. A small window downloads the new version, checks it, and closes, and the AWA page reloads with the new version.

- It only downloads from this repository's releases and only installs a package whose SHA-256 checksum matches.
- It only touches the AMC folder you chose and needs no administrator rights.
- **Nothing happens after "Update now"?** Run `AMC-Setup.bat` again, and make sure AMC is loaded from the folder the setup created.
- **Removing it:** double-click `AMC-Remove-Updater.bat` in the `updater` folder.

## 🔒 Privacy
- AMC only runs on alienwarearena.com and reads your own AWA pages to show your progress.
- Everything is stored in your browser.
- Apart from AWA, it only loads public files from this repository (version info, events, artifact and giveaway lists), asks Twitch which AWA streamers are live (only public streamer names are sent), and loads fonts and icons.
- No tracking, no accounts, nothing about you is sent anywhere else.

## 🔮 Upcoming
- [ ] Mini-Tour to explain how the widget works and each section.

## 💖 Credits
- **简体中文 translation**｜[@BOOGAY](https://github.com/BOOGAY)
