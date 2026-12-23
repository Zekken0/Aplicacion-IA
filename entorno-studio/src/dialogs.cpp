#include "dialogs.h"
#include <cstdlib>
#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <commdlg.h>
#include <shellapi.h>
#include <shlobj.h>
static std::wstring wide(const std::string& s) { int n = MultiByteToWideChar(CP_UTF8, 0, s.data(), (int)s.size(), nullptr, 0); std::wstring w(n, 0); MultiByteToWideChar(CP_UTF8, 0, s.data(), (int)s.size(), w.data(), n); return w; }
static std::string narrow(const wchar_t* w) { int n = WideCharToMultiByte(CP_UTF8, 0, w, -1, nullptr, 0, nullptr, nullptr); std::string s(n > 0 ? n - 1 : 0, 0); if (n > 1) WideCharToMultiByte(CP_UTF8, 0, w, -1, s.data(), n, nullptr, nullptr); return s; }
static std::string fileDialog(bool save, const char* title, const char* name, const char* pattern, const char* ext) {
	std::wstring filter = wide(name); filter += L'\0'; filter += wide(pattern); filter += L'\0';
	std::wstring t = wide(title), e = wide(ext ? ext : ""); wchar_t buf[4096] = L"";
	OPENFILENAMEW o{}; o.lStructSize = sizeof o; o.hwndOwner = GetActiveWindow(); o.lpstrFilter = filter.c_str(); o.lpstrFile = buf; o.nMaxFile = 4096; o.lpstrTitle = t.c_str(); o.lpstrDefExt = ext ? e.c_str() : nullptr;
	o.Flags = OFN_NOCHANGEDIR | (save ? OFN_OVERWRITEPROMPT : OFN_FILEMUSTEXIST);
	return (save ? GetSaveFileNameW(&o) : GetOpenFileNameW(&o)) ? narrow(buf) : "";
}
bool haveDialogs() { return true; }
std::string openFileDialog(const char* t, const char* n, const char* p) { return fileDialog(false, t, n, p, nullptr); }
std::string saveFileDialog(const char* t, const char* n, const char* p, const char* e) { return fileDialog(true, t, n, p, e); }
std::string pickFolderDialog(const char* title) {
	std::wstring t = wide(title); BROWSEINFOW b{}; b.hwndOwner = GetActiveWindow(); b.lpszTitle = t.c_str(); b.ulFlags = BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE;
	CoInitialize(nullptr);
	PIDLIST_ABSOLUTE id = SHBrowseForFolderW(&b); wchar_t buf[MAX_PATH] = L"";
	if (id) { SHGetPathFromIDListW(id, buf); CoTaskMemFree(id); }
	CoUninitialize();
	return narrow(buf);
}
void showFolder(const std::string& p) { ShellExecuteW(nullptr, L"open", wide(p).c_str(), nullptr, nullptr, SW_SHOWNORMAL); }
std::string documentsFolder() { wchar_t buf[MAX_PATH] = L""; return SUCCEEDED(SHGetFolderPathW(nullptr, CSIDL_PERSONAL, nullptr, 0, buf)) ? narrow(buf) : "."; }
#else
bool haveDialogs() { return false; }
std::string openFileDialog(const char*, const char*, const char*) { return ""; }
std::string saveFileDialog(const char*, const char*, const char*, const char*) { return ""; }
std::string pickFolderDialog(const char*) { return ""; }
void showFolder(const std::string&) {}
std::string documentsFolder() { const char* h = getenv("HOME"); return h ? h : "."; }
#endif
