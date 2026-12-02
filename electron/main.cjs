/**
 * Electron Main Process for Qayd Law Firm Management System
 * Optimized for Fedora Linux / Red Hat / GNOME Files (Nautilus) / Ubuntu / Windows
 */

const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');

// Prevent multiple instances on Linux to protect IndexedDB / local backing store
const gotTheLock = app.requestSingleInstanceLock();
let mainWindow = null;

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// Local office paths on Linux / User Home
function settingsFile() { return path.join(app.getPath('userData'), 'qayd-settings.json'); }
function readSettings() { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } }
function writeSettings(s) { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2), 'utf8'); }

function getOfficeRoot() {
  const home = app.getPath('home');
  const custom = readSettings().officeRoot;
  const root = custom && typeof custom === 'string' ? custom : path.join(home, 'مكتب المحامي');
  if (!fs.existsSync(root)) {
    fs.mkdirSync(root, { recursive: true });
  }
  return root;
}

// مجلد ملفات المكتب (قضائية وإجرائية). كان اسمه «القضايا»؛ يُنقل تلقائيًا مرة واحدة.
function getCasesDir() {
  const root = getOfficeRoot();
  const p = path.join(root, 'ملفات المكتب');
  const legacy = path.join(root, 'القضايا');
  try {
    if (!fs.existsSync(p) && fs.existsSync(legacy)) fs.renameSync(legacy, p);
  } catch (e) { console.warn('تعذر نقل مجلد القضايا:', e.message); }
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  return p;
}

function getArchiveDir() {
  const p = path.join(getOfficeRoot(), 'الأرشيف');
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  return p;
}

function getDocumentsDir() {
  const p = path.join(getOfficeRoot(), 'المستندات والعقود');
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  return p;
}

// Fallback executor for Linux xdg-open
function openLinuxPath(targetPath) {
  return new Promise((resolve) => {
    shell.openPath(targetPath).then((err) => {
      if (err) {
        // Fallback directly to xdg-open for Fedora GNOME Files
        // execFile بدل exec: لا يمر المسار عبر الصدفة فلا يمكن حقن أوامر بأسماء ملفات خبيثة
        execFile('xdg-open', [String(targetPath)], (execErr) => {
          if (execErr) {
            resolve({ success: false, error: execErr.message });
          } else {
            resolve({ success: true, path: targetPath });
          }
        });
      } else {
        resolve({ success: true, path: targetPath });
      }
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    title: 'قيد - نظام إدارة مكتب المحاماة',
    icon: path.join(__dirname, '../dist/icons/icon-512x512.png'),
    backgroundColor: '#FBFAF7',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') void shell.openExternal(url);
    } catch {
      // Ignore malformed or unsupported external URLs.
    }
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowed = process.env.NODE_ENV === 'development' && url.startsWith('http://localhost:3000');
    if (!allowed) event.preventDefault();
  });

  // Remove default menu for sleek, modern application appearance
  Menu.setApplicationMenu(null);

  // In development, load localhost:3000; in production, load dist/index.html
  // وضع التطوير صراحةً فقط (NODE_ENV=development)؛ غير ذلك يُحمَّل dist/ المبني، فيعمل `npx electron .` بعد `npm run build`.
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    const devUrl = process.env.DEV_URL || 'http://localhost:3000';
    mainWindow.loadURL(devUrl).catch(() => {
      // Fallback if dev server is starting
      setTimeout(() => mainWindow.loadURL(devUrl), 2000);
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

if (gotTheLock) {
  app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ==========================================
// IPC HANDLERS FOR FEDORA LINUX & LOCAL FS
// ==========================================

// 1. Get office root directory
ipcMain.handle('get-office-root', async () => {
  return { success: true, path: getOfficeRoot() };
});

// 2. Open office root directory in Nautilus / GNOME Files
ipcMain.handle('open-office-root', async () => {
  try {
    const root = getOfficeRoot();
    return await openLinuxPath(root);
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// 3. Open a specific case folder on local device
ipcMain.handle('open-case-folder', async (event, folderName) => {
  try {
    if (typeof folderName !== 'string' || !folderName.trim()) return { success: false, error: 'اسم المجلد غير محدد' };
    const safeName = folderName.replace(/[\/\\:*?"<>|]/g, '_').trim();
    // يمنع الأسماء المكوّنة من نقاط فقط (.. أو .) حتى لا يخرج المسار من مجلد القضايا
    if (/^\.+$/.test(safeName)) return { success: false, error: 'اسم المجلد غير صالح' };

    // Check cases dir first, then archive dir
    for (const base of [getCasesDir(), getArchiveDir()]) {
      const folderPath = path.join(base, safeName);
      if (fs.existsSync(folderPath)) {
        return await openLinuxPath(folderPath);
      }
    }

    // If not exists yet, create it and open it!
    const newPath = path.join(getCasesDir(), safeName);
    fs.mkdirSync(newPath, { recursive: true });
    return await openLinuxPath(newPath);
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// 4. Create structured case folder
ipcMain.handle('create-case-folder', async (event, caseCode, clientName, caseData) => {
  try {
    const safeCode = (caseCode || 'قضية').replace(/[\/\\:*?"<>|]/g, '_').trim();
    const safeClient = (clientName || 'موكل').replace(/[\/\\:*?"<>|]/g, '_').trim();
    const folderName = `${safeCode} - ${safeClient}`;
    const folderPath = path.join(getCasesDir(), folderName);

    fs.mkdirSync(folderPath, { recursive: true });
    fs.mkdirSync(path.join(folderPath, 'مستندات الموكل'), { recursive: true });
    fs.mkdirSync(path.join(folderPath, 'المذكرات والأحكام'), { recursive: true });
    fs.mkdirSync(path.join(folderPath, 'إيصالات السداد'), { recursive: true });

    if (caseData) {
      fs.writeFileSync(
        path.join(folderPath, 'بيانات_القضية.json'),
        JSON.stringify(caseData, null, 2),
        'utf8'
      );
    }

    return { success: true, path: folderPath };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// 5. Open any local directory
ipcMain.handle('open-local-folder', async (event, folderPath) => {
  try {
    if (typeof folderPath !== 'string' || !folderPath.trim()) return { success: false, error: 'المسار غير صالح' };
    // يُسمح فقط بالمجلدات داخل مجلد المكتب أو داخل مجلد المستخدم
    const resolved = path.resolve(folderPath);
    const home = path.resolve(app.getPath('home')) + path.sep;
    if (!(resolved + path.sep).startsWith(home)) return { success: false, error: 'المسار خارج مجلد المستخدم' };
    folderPath = resolved;
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }
    // يُفتح المجلدات فقط؛ فتح ملف عبر هذا المسار قد يشغّله ببرنامج خارجي
    if (!fs.statSync(folderPath).isDirectory()) return { success: false, error: 'المسار ليس مجلدًا' };
    return await openLinuxPath(folderPath);
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// 6. Select directory dialog
ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: 'اختر مجلد العمل أو القضايا'
  });
  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }
  return { canceled: false, path: result.filePaths[0] };
});

// 7. Select file dialog
ipcMain.handle('select-file', async (event, options) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    title: options?.title || 'اختر مستنداً',
    filters: options?.filters || [{ name: 'جميع الملفات', extensions: ['*'] }]
  });
  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }
  return { canceled: false, path: result.filePaths[0] };
});

// 8. حفظ الورقة المعروضة كـ PDF في مجلد المكتب ثم فتحها (يستخدم قواعد @media print نفسها)
ipcMain.handle('print-to-pdf', async (event, name) => {
  try {
    if (!mainWindow) return { success: false, error: 'لا توجد نافذة' };
    const dir = path.join(getOfficeRoot(), 'الطباعة');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const safe = String(name || 'ورقة').replace(/[\/\\:*?"<>|]/g, '_').trim().slice(0, 80) || 'ورقة';
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const file = path.join(dir, `${safe}-${stamp}.pdf`);
    const data = await mainWindow.webContents.printToPDF({ pageSize: 'A4', printBackground: false, preferCSSPageSize: true });
    fs.writeFileSync(file, data);
    await openLinuxPath(file);
    return { success: true, path: file };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// ==========================================
// المستندات والنسخ الاحتياطية داخل مجلد المكتب (يُزامَن بتطبيق MEGA أو Syncthing وغيرهما)
// ==========================================
const safeName = (s, fallback) => String(s || fallback).replace(/[\/\\:*?"<>|]/g, '_').replace(/^\.+/, '_').replace(/\s+/g, ' ').trim().slice(0, 100) || fallback;
function insideRoot(p) {
  const root = path.resolve(getOfficeRoot()) + path.sep;
  return path.resolve(p).startsWith(root);
}

// 9. إعدادات المجلد (قراءة / تغيير)
ipcMain.handle('get-office-settings', async () => ({ success: true, officeRoot: getOfficeRoot() }));
ipcMain.handle('choose-office-root', async () => {
  const r = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory', 'createDirectory'], title: 'اختر مجلد مكتب المحامي (المستندات والنسخ الاحتياطية)' });
  if (r.canceled || !r.filePaths.length) return { success: false, canceled: true };
  const s = readSettings(); s.officeRoot = r.filePaths[0]; writeSettings(s);
  return { success: true, officeRoot: r.filePaths[0] };
});

// 10. حفظ مستند (Data URL) داخل مجلد الملف: القضايا/<كود - موكل>/<مجلد فرعي>/اسم الملف
ipcMain.handle('save-document', async (event, payload) => {
  try {
    const { fileCode, clientName, folder, fileName, dataUrl } = payload || {};
    const m = /^data:[^;]*;base64,(.*)$/s.exec(dataUrl || '');
    if (!m) return { success: false, error: 'بيانات الملف غير صالحة' };
    const dir = path.join(getCasesDir(), `${safeName(fileCode, 'ملف')} - ${safeName(clientName, 'موكل')}`, safeName(folder, 'مستندات الموكل'));
    fs.mkdirSync(dir, { recursive: true });
    const base = safeName(fileName, 'مستند');
    const ext = path.extname(base);
    const stem = base.slice(0, base.length - ext.length);
    let target = path.join(dir, base), n = 1;
    while (fs.existsSync(target)) { target = path.join(dir, `${stem} (${n++})${ext}`); }
    fs.writeFileSync(target, Buffer.from(m[1], 'base64'));
    return { success: true, path: target };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// 11. فتح ملف محفوظ (فقط من داخل مجلد المكتب)
ipcMain.handle('open-file', async (event, filePath) => {
  try {
    if (!filePath) return { success: false, error: 'المسار غير صالح' };
    // ملفات حُفظت قبل تغيير اسم المجلد من «القضايا» إلى «ملفات المكتب»
    if (!fs.existsSync(filePath) && filePath.includes(`${path.sep}القضايا${path.sep}`)) {
      filePath = filePath.replace(`${path.sep}القضايا${path.sep}`, `${path.sep}ملفات المكتب${path.sep}`);
    }
    if (!insideRoot(filePath)) return { success: false, error: 'المسار خارج مجلد المكتب' };
    if (!fs.existsSync(filePath)) return { success: false, error: 'الملف غير موجود (ربما نُقل أو لم يُزامَن بعد)' };
    return await openLinuxPath(filePath);
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// 12. نسخة احتياطية للبيانات (JSON) داخل «نسخ احتياطية»؛ يُحتفظ بآخر 30 نسخة
ipcMain.handle('write-backup', async (event, name, json) => {
  try {
    const dir = path.join(getOfficeRoot(), 'نسخ احتياطية');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, safeName(name, 'qayd-backup') + '.json');
    fs.writeFileSync(file, json, 'utf8');
    const old = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => b.t - a.t).slice(30);
    for (const o of old) { try { fs.unlinkSync(path.join(dir, o.f)); } catch {} }
    return { success: true, path: file };
  } catch (e) {
    return { success: false, error: e.message };
  }
});
