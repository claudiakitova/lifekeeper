#!/usr/bin/env python3
"""Copies your messages out of an iPhone backup on this computer, so Lifekeeper can read them: iMessage and texts, every
WhatsApp chat at once, and your contacts, which put names on the numbers. On a Mac it can also copy Messages and
Contacts from the Mac itself. Nothing is sent anywhere, and the backup is only read.

    python iphone.py                                # list the iPhone backups on this computer
    python iphone.py EXPORTS [--backup ID] [--password PASSWORD]
                                                    # copy the newest backup's messages (or the chosen one's) into EXPORTS
    python iphone.py EXPORTS --mac                  # on a Mac: copy Messages and Contacts from this Mac

To make a backup, connect the iPhone and open the Apple Devices app or iTunes (Windows) or Finder (Mac), choose
"Back up all of the data on your iPhone to this computer", then "Back Up Now". If "Encrypt local backup" is on, the copy
needs that password and the iphone_backup_decrypt package (pip install iphone_backup_decrypt).

The copy goes into EXPORTS/iphone-YYYY-MM (the month of the backup). Every copy is kept: an iPhone set to keep messages
for a year forgets older ones, so an older copy may hold messages a newer one doesn't. Lifekeeper counts each message once.
Photos aren't copied: with iCloud Photos on they aren't in the backup, and the ones that are have no dates Lifekeeper can read yet.
"""
import argparse
import hashlib
import os
import plistlib
import shutil
import sqlite3
import sys
import tempfile
from datetime import datetime
from pathlib import Path

# (what it is, iPhone domain, path inside the domain, where the copy goes inside the iphone-YYYY-MM folder)
WANTED = [
    ("messages", "HomeDomain", "Library/SMS/sms.db", "sms.db"),
    ("contacts", "HomeDomain", "Library/AddressBook/AddressBook.sqlitedb", "AddressBook.sqlitedb"),
    ("WhatsApp", "AppDomainGroup-group.net.whatsapp.WhatsApp.shared", "ChatStorage.sqlite", "whatsapp/ChatStorage.sqlite"),
    ("WhatsApp Business", "AppDomainGroup-group.net.whatsapp.WhatsAppSMB.shared", "ChatStorage.sqlite", "whatsapp-business/ChatStorage.sqlite"),
]
ABOUT = "About this copy.txt"


class Problem(Exception):
    """Something the person can fix, said in plain words."""


def backup_folders():
    """Where iTunes, the Apple Devices app and Finder keep iPhone backups."""
    home = Path.home()
    if sys.platform == "win32":
        folders = [Path(os.environ.get("USERPROFILE") or home) / "Apple" / "MobileSync" / "Backup"]  # Apple Devices, iTunes from the Store
        if os.environ.get("APPDATA"):
            folders.append(Path(os.environ["APPDATA"]) / "Apple Computer" / "MobileSync" / "Backup")  # iTunes from apple.com
        return folders
    if sys.platform == "darwin":
        return [home / "Library" / "Application Support" / "MobileSync" / "Backup"]
    return [home / ".local" / "share" / "MobileSync" / "Backup"]  # where libimobiledevice users often keep them


def mac_permission():
    return Problem("Your Mac needs to let Lifekeeper read this. Open System Settings → Privacy & Security → Full Disk Access, "
                   "turn on Lifekeeper (or Terminal, for the script), then try again.")


def backups(folders=None):
    """The backups on this computer, newest first: id, folder, device name, iOS version, backup day, encrypted or not."""
    found = []
    for folder in folders or backup_folders():
        try:
            candidates = sorted(path for path in folder.iterdir() if path.is_dir()) if folder.is_dir() else []
        except PermissionError:
            raise mac_permission() from None
        for path in candidates:
            if not (path / "Manifest.plist").is_file():
                continue
            try:
                info = plistlib.loads((path / "Info.plist").read_bytes()) if (path / "Info.plist").is_file() else {}
                manifest = plistlib.loads((path / "Manifest.plist").read_bytes())
            except PermissionError:
                raise mac_permission() from None
            except (OSError, ValueError, plistlib.InvalidFileException):
                continue
            when = info.get("Last Backup Date") or manifest.get("Date")
            day = when.strftime("%Y-%m-%d") if isinstance(when, datetime) else datetime.fromtimestamp(path.stat().st_mtime).strftime("%Y-%m-%d")
            found.append({"id": path.name, "path": str(path), "device": info.get("Device Name") or info.get("Display Name") or "iPhone",
                          "ios": info.get("Product Version") or "", "day": day, "encrypted": bool(manifest.get("IsEncrypted"))})
    return sorted(found, key=lambda item: item["day"], reverse=True)


def self_contained(source, wal, target):
    """Write a database as one file, with what's still in its "-wal" journal folded in, so it can be read anywhere."""
    with tempfile.TemporaryDirectory() as work:
        database = Path(work) / "copy.sqlite"
        shutil.copyfile(source, database)
        if wal:
            shutil.copyfile(wal, Path(work) / "copy.sqlite-wal")
        target.parent.mkdir(parents=True, exist_ok=True)
        partial = target.with_name(target.name + ".part")
        partial.unlink(missing_ok=True)
        old, new = sqlite3.connect(database), sqlite3.connect(partial)
        try:
            old.backup(new)
            new.execute("PRAGMA journal_mode = DELETE")  # an ordinary single file, not one that expects a journal next to it
        finally:
            new.close()
            old.close()
        os.replace(partial, target)


def stored(backup, domain, relative):
    """The file in a plain backup that holds domain/relative, or None. Files are named by a hash of their path."""
    name = None
    manifest = backup / "Manifest.db"
    if manifest.is_file():
        connection = sqlite3.connect(manifest.resolve().as_uri() + "?immutable=1", uri=True)
        try:
            row = connection.execute("SELECT fileID FROM Files WHERE domain = ? AND relativePath = ? AND flags = 1", (domain, relative)).fetchone()
        finally:
            connection.close()
        if not row:
            return None
        name = row[0]
    name = name or hashlib.sha1(f"{domain}-{relative}".encode()).hexdigest()
    for path in (backup / name[:2] / name, backup / name):  # iOS 10 and later keep files in folders by their first two letters
        if path.is_file():
            return path
    return None


def unlocked(backup, password):
    """An encrypted backup, opened with its password."""
    if not password:
        raise Problem("This backup is encrypted. Type the password you chose for it in the Apple Devices app, iTunes or Finder.")
    try:
        from iphone_backup_decrypt import EncryptedBackup
    except ImportError:
        raise Problem("Encrypted backups need one more package: pip install iphone_backup_decrypt") from None
    try:
        opened = EncryptedBackup(backup_directory=str(backup), passphrase=password)
        opened.test_decryption()
    except Exception as error:  # the library says "incorrect passphrase" in its own words
        if "passphrase" in str(error).lower() or type(error).__name__ == "IncorrectPassphraseError":
            raise Problem("That password didn't open the backup. It's the one chosen for encrypted backups, not the iPhone's passcode.") from None
        raise Problem("This backup couldn't be opened. It may be unfinished or damaged: make a new one and try again.") from error
    return opened


def counted(path, table):
    try:
        connection = sqlite3.connect(Path(path).resolve().as_uri() + "?immutable=1", uri=True)
        try:
            return connection.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
        finally:
            connection.close()
    except sqlite3.Error:
        return 0


def target_folder(exports, month, backup_id):
    """exports/iphone-YYYY-MM, or iphone-YYYY-MM-2 and on when that month already holds another iPhone's copy."""
    for number in range(1, 100):
        folder = Path(exports) / (f"iphone-{month}" if number == 1 else f"iphone-{month}-{number}")
        about = folder / ABOUT
        if not folder.exists() or (about.is_file() and backup_id in about.read_text(encoding="utf-8", errors="replace")):
            return folder
    raise Problem("There are too many iPhone copies for this month in your folder.")


def copy_backup(backup, exports, password=None, progress=print):
    """Copy the messages, contacts and WhatsApp chats out of one backup (a dict from backups()). Returns what was copied."""
    path = Path(backup["path"])
    folder = target_folder(exports, backup["day"][:7], backup["id"])
    opened = unlocked(path, password) if backup["encrypted"] else None
    copied = {}
    try:
        with tempfile.TemporaryDirectory() as work:
            for what, domain, relative, name in WANTED:
                progress(f"Copying {what}")
                if opened is None:
                    source, wal = stored(path, domain, relative), stored(path, domain, relative + "-wal")
                else:
                    source, wal = Path(work) / "file", Path(work) / "file-wal"
                    for suffix, out in (("", source), ("-wal", wal)):
                        out.unlink(missing_ok=True)
                        try:
                            opened.extract_file(relative_path=relative + suffix, domain_like=domain, output_filename=str(out))
                        except FileNotFoundError:
                            pass
                    source, wal = (source if source.is_file() else None), (wal if wal.is_file() else None)
                if source is None:
                    continue
                self_contained(source, wal, folder / name)
                copied[what] = str(folder / name)
    finally:
        del opened  # the library removes its temporary decrypted list of files when it's let go
    if not copied:
        raise Problem("No messages were found in this backup. Make a new one with \"Back up all of the data on your iPhone to this computer\".")
    (folder / ABOUT).write_text(
        f"Copied by Lifekeeper on {datetime.now():%Y-%m-%d} from the iPhone backup of \"{backup['device']}\""
        f"{' (iOS ' + backup['ios'] + ')' if backup['ios'] else ''} made on {backup['day']}.\nBackup id: {backup['id']}\n"
        "Lifekeeper reads these files as they are. The backup itself wasn't changed.\n", encoding="utf-8")
    return {"folder": str(folder), "copied": sorted(copied),
            "messages": counted(copied["messages"], "message") if "messages" in copied else 0,
            "whatsapp": sum(counted(copied[what], "ZWAMESSAGE") for what in ("WhatsApp", "WhatsApp Business") if what in copied)}


def copy_mac(exports, progress=print):
    """On a Mac: Messages (with iCloud, every message ever synced) and Contacts, from the Mac itself."""
    if sys.platform != "darwin":
        raise Problem("This copies Messages from a Mac. On this computer, use an iPhone backup.")
    home = Path.home()
    messages = home / "Library" / "Messages" / "chat.db"
    books = home / "Library" / "Application Support" / "AddressBook"
    folder = Path(exports) / f"mac-messages-{datetime.now():%Y-%m}"
    try:
        if not messages.is_file():
            raise Problem("There are no messages in Messages on this Mac.")
        progress("Copying Messages")
        self_contained(messages, messages.with_name("chat.db-wal") if messages.with_name("chat.db-wal").is_file() else None, folder / "chat.db")
        progress("Copying Contacts")
        for number, book in enumerate(sorted(books.glob("**/AddressBook-v22.abcddb"))):
            wal = book.with_name(book.name + "-wal")
            self_contained(book, wal if wal.is_file() else None, folder / "contacts" / str(number) / "AddressBook-v22.abcddb")
    except PermissionError:
        raise mac_permission() from None
    return {"folder": str(folder), "copied": ["messages", "contacts"], "messages": counted(folder / "chat.db", "message"), "whatsapp": 0}


def main():
    parser = argparse.ArgumentParser(description="Copy messages out of an iPhone backup on this computer. Nothing leaves it.")
    parser.add_argument("exports", nargs="?", help="your exports folder; without it, the backups are listed")
    parser.add_argument("--backup", help="the backup's id (from the list); the newest one if left out")
    parser.add_argument("--password", help="the password of an encrypted backup")
    parser.add_argument("--mac", action="store_true", help="copy Messages and Contacts from this Mac instead")
    args = parser.parse_args()
    try:
        if args.mac:
            result = copy_mac(args.exports or sys.exit("Say which exports folder to copy into."))
        else:
            found = backups()
            if not args.exports:
                for item in found:
                    print(f"{item['id']}  {item['device']}  iOS {item['ios']}  {item['day']}{'  encrypted' if item['encrypted'] else ''}")
                print("" if found else "There are no iPhone backups on this computer.")
                return
            chosen = [item for item in found if not args.backup or item["id"].startswith(args.backup)]
            if not chosen:
                sys.exit("There is no such iPhone backup on this computer." if found else "There are no iPhone backups on this computer.")
            result = copy_backup(chosen[0], args.exports, args.password)
    except Problem as problem:
        sys.exit(str(problem))
    print(f"Copied {', '.join(result['copied'])} into {result['folder']}: {result['messages']:,} messages, "
          f"{result['whatsapp']:,} WhatsApp messages.")


if __name__ == "__main__":
    main()
