/**
 * Desktop Bridge for Fedora Linux & Local Filesystem
 * Interacts with Electron main process when available, or provides clean web fallback.
 */

declare global {
  interface Window {
    electronAPI?: {
      isElectron: boolean;
      platform: string;
      getOfficeRoot: () => Promise<{ success: boolean; path?: string; error?: string }>;
      openOfficeRoot: () => Promise<{ success: boolean; path?: string; error?: string }>;
      openCaseFolder: (folderName: string) => Promise<{ success: boolean; path?: string; error?: string }>;
      createCaseFolder: (caseCode: string, clientName: string, caseData: any) => Promise<{ success: boolean; path?: string; error?: string }>;
      openLocalFolder: (folderPath: string) => Promise<{ success: boolean; path?: string; error?: string }>;
      selectDirectory: () => Promise<{ canceled: boolean; path?: string }>;
      selectFile: (options?: any) => Promise<{ canceled: boolean; path?: string }>;
      printToPdf: (name: string) => Promise<{ success: boolean; path?: string; error?: string }>;
      getOfficeSettings: () => Promise<{ success: boolean; officeRoot?: string }>;
      chooseOfficeRoot: () => Promise<{ success: boolean; canceled?: boolean; officeRoot?: string }>;
      saveDocument: (payload: { fileCode: string; clientName: string; folder?: string; fileName: string; dataUrl: string }) => Promise<{ success: boolean; path?: string; error?: string }>;
      openFile: (filePath: string) => Promise<{ success: boolean; path?: string; error?: string }>;
      writeBackup: (name: string, json: string) => Promise<{ success: boolean; path?: string; error?: string }>;
    };
  }
}

export const isDesktopApp = (): boolean => {
  return typeof window !== 'undefined' && !!window.electronAPI?.isElectron;
};

export const openLocalCaseFolder = async (fileCode: string, clientName: string): Promise<{ success: boolean; message: string }> => {
  const folderName = `${fileCode || 'قضية'} - ${clientName || 'موكل'}`;
  
  if (isDesktopApp() && window.electronAPI?.openCaseFolder) {
    const res = await window.electronAPI.openCaseFolder(folderName);
    if (res.success) {
      return { success: true, message: `تم فتح مجلد القضية المحلي بنجاح` };
    }
    return { success: false, message: res.error || 'تعذر فتح المجلد المحلي' };
  }

  // Running in browser preview
  const estimatedPath = `~/مكتب المحامي/القضايا/${folderName}`;
  return {
    success: true,
    message: `مسار مجلد القضية على نظام لينكس فيدورا: ${estimatedPath}`
  };
};

export const openLocalOfficeRoot = async (): Promise<{ success: boolean; message: string }> => {
  if (isDesktopApp() && window.electronAPI?.openOfficeRoot) {
    const res = await window.electronAPI.openOfficeRoot();
    if (res.success) {
      return { success: true, message: `تم فتح المجلد الرئيسي لمكتب المحامي` };
    }
    return { success: false, message: res.error || 'تعذر فتح المجلد الرئيسي' };
  }

  return {
    success: true,
    message: `المجلد الرئيسي للمكتب على نظام فيدورا: ~/مكتب المحامي`
  };
};
