"""Getting your data: iPhone and Mac message databases are read right, iPhone backups are found and copied (plain,
encrypted, and with messages still in the database's journal), and exports in Downloads are recognized and moved.
Everything here is made up.

    python -m unittest tests.test_collect
"""
import hashlib
import os
import plistlib
import shutil
import sqlite3
import sys
import tempfile
import time
import types
import unittest
import zipfile
from unittest import mock
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "toolkit" / "lifekeeper"))
import collect  # noqa: E402
import iphone  # noqa: E402
import lifekeeper  # noqa: E402

try:  # iPhone photos (.heic) are dated only when Pillow and pillow-heif are installed
    from PIL import Image
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pillow_heif = None

APPLE = 978307200


def apple_ns(day, hour=12):
    """Messages' clock since iOS 11: nanoseconds since Jan 1, 2001."""
    return int((datetime.fromisoformat(f"{day}T{hour:02}:00:00+00:00").timestamp() - APPLE) * 1_000_000_000)


def apple_s(day, hour=12):
    """WhatsApp's clock, and Messages' before iOS 11: seconds since Jan 1, 2001."""
    return datetime.fromisoformat(f"{day}T{hour:02}:00:00+00:00").timestamp() - APPLE


def database(path, script, rows, wal=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path)
    if wal:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.execute("PRAGMA wal_autocheckpoint = 0")
    connection.executescript(script)
    for table, values in rows:
        for value in values:
            connection.execute(f"INSERT INTO {table} VALUES ({', '.join('?' * len(value))})", value)
    connection.commit()
    return connection  # left open: a WAL database keeps its newest rows in the "-wal" file until it's closed


MESSAGES = """
CREATE TABLE handle (ROWID INTEGER PRIMARY KEY, id TEXT, service TEXT);
CREATE TABLE message (ROWID INTEGER PRIMARY KEY, guid TEXT, text TEXT, handle_id INTEGER, date INTEGER, is_from_me INTEGER,
                      item_type INTEGER DEFAULT 0, associated_message_type INTEGER DEFAULT 0);
CREATE TABLE chat (ROWID INTEGER PRIMARY KEY, chat_identifier TEXT, display_name TEXT, style INTEGER);
CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER);
CREATE TABLE chat_handle_join (chat_id INTEGER, handle_id INTEGER);
"""
CONTACTS = """
CREATE TABLE ABPerson (ROWID INTEGER PRIMARY KEY, First TEXT, Last TEXT, Organization TEXT);
CREATE TABLE ABMultiValue (UID INTEGER PRIMARY KEY, record_id INTEGER, property INTEGER, value TEXT);
"""
WHATSAPP = """
CREATE TABLE ZWACHATSESSION (Z_PK INTEGER PRIMARY KEY, ZCONTACTJID VARCHAR, ZPARTNERNAME VARCHAR, ZSESSIONTYPE INTEGER);
CREATE TABLE ZWAMESSAGE (Z_PK INTEGER PRIMARY KEY, ZCHATSESSION INTEGER, ZISFROMME INTEGER, ZMESSAGEDATE TIMESTAMP,
                         ZMESSAGETYPE INTEGER, ZSTANZAID VARCHAR, ZTEXT VARCHAR);
"""


def messages_rows():
    handles = [(1, "+15550102345", "iMessage"), (2, "leo@example.com", "iMessage"), (3, "+15559990000", "SMS"), (4, "+15550107777", "iMessage")]
    chats = [(1, "+15550102345", "", 45), (2, "chat100", "Book club", 43), (3, "chat200", "", 43), (4, "+15559990000", "", 45)]
    members = [(1, 1), (2, 1), (2, 2), (2, 4), (3, 1), (3, 2), (4, 3)]
    messages = [  # rowid, guid, text, handle, date, mine, item_type, reaction
        (1, "G1", "hi", 1, apple_ns("2024-03-09"), 0, 0, 0),
        (2, "G2", "hello", 0, apple_ns("2024-03-09", 13), 1, 0, 0),
        (3, "G3", "Loved “hello”", 1, apple_ns("2024-03-09", 14), 0, 0, 2000),  # a reaction, not a message
        (4, "G4", "book?", 2, apple_ns("2024-04-02"), 0, 0, 0),
        (5, "G5", None, 0, apple_ns("2024-04-02", 13), 1, 1, 0),  # "you named the conversation": a notice
        (6, "G6", "plans", 1, apple_ns("2024-05-01"), 0, 0, 0),
        (7, "G7", "who is this", 3, apple_ns("2024-05-02"), 0, 0, 0),
        (8, "G8", "old one", 1, int(apple_s("2012-06-01")), 0, 0, 0),  # seconds, as before iOS 11
    ]
    joins = [(1, 1), (1, 2), (1, 3), (2, 4), (2, 5), (3, 6), (4, 7), (1, 8)]
    return [("handle", handles), ("chat", chats), ("chat_handle_join", members), ("message", messages), ("chat_message_join", joins)]


def contacts_rows():
    people = [(1, "Anna", "Berg", None), (2, "Leo", "Hart", None), (3, "Mom", None, None)]
    values = [(1, 1, 3, "(555) 010-2345"), (2, 2, 4, "Leo@Example.com"), (3, 3, 3, "+1 555 010 7777")]
    return [("ABPerson", people), ("ABMultiValue", values)]


def whatsapp_rows():
    sessions = [(1, "15550102345@s.whatsapp.net", "Anna Berg", 0), (2, "120363000@g.us", "Family", 1), (3, "status@broadcast", "", 3),
                (4, "15559990000@s.whatsapp.net", "+1 555 999 0000", 0), (5, "15550107777@s.whatsapp.net", "", 0),
                (6, "1203630001@newsletter", "News", 5)]
    messages = [(1, 1, 0, apple_s("2024-03-10"), 0, "W1", "hey"), (2, 1, 1, apple_s("2024-03-10", 13), 0, "W2", "hey you"),
                (3, 2, 0, apple_s("2024-03-11"), 6, "W3", None),  # "Anna joined": a notice
                (4, 2, 1, apple_s("2024-03-11", 13), 0, "W4", "dinner?"), (5, 3, 0, apple_s("2024-03-12"), 0, "W5", "status"),
                (6, 4, 0, apple_s("2024-03-13"), 0, "W6", "hi"), (7, 5, 1, apple_s("2024-03-14"), 0, "W7", "call me"),
                (8, 6, 0, apple_s("2024-03-15"), 0, "W8", "news")]
    return [("ZWACHATSESSION", sessions), ("ZWAMESSAGE", messages)]


class Databases(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.root = Path(self.folder.name) / "exports"
        phone = self.root / "iphone-2024-06"
        for name, script, rows in (("sms.db", MESSAGES, messages_rows()), ("AddressBook.sqlitedb", CONTACTS, contacts_rows()),
                                   ("whatsapp/ChatStorage.sqlite", WHATSAPP, whatsapp_rows())):
            database(phone / name, script, rows).close()

    def tearDown(self):
        self.folder.cleanup()

    def test_messages_contacts_and_whatsapp(self):
        life = lifekeeper.build(self.root, [])
        self.assertEqual(life.read["text messages"], 6)  # 8 rows less a reaction and a notice
        self.assertEqual(life.people["Anna Berg"]["messages"], 3 + 2)  # iMessage (with the old one) and WhatsApp: one person
        self.assertEqual(life.people["Anna Berg"]["first"], "2012-06-01")
        self.assertEqual(life.talk["2024-04"]["Book club (group)"], 1)
        self.assertEqual(life.talk["2024-05"]["Anna Berg, Leo Hart (group)"], 1)  # a group with no name is named after its people
        self.assertEqual(life.people["Family (group)"]["messages"], 1)
        self.assertEqual(life.people["Mom"]["messages"], 1)  # WhatsApp gave only a number; the contacts named it
        self.assertEqual(life.people["an unknown number"]["messages"], 2)  # never the number itself
        self.assertNotIn("News", life.people)  # channels and status updates aren't conversations
        self.assertEqual(life.read["WhatsApp chats"], 4)
        self.assertEqual(life.sent["2024-03"], 1 + 2 + 1)
        page = lifekeeper.render(life, "test")
        self.assertNotIn("555", page)

    def test_an_older_copy_counts_each_message_once(self):
        older = self.root / "iphone-2024-01.zip"  # an older copy, zipped: read from inside the zip
        with zipfile.ZipFile(older, "w") as archive:
            archive.write(self.root / "iphone-2024-06" / "sms.db", "sms.db")
            archive.write(self.root / "iphone-2024-06" / "whatsapp" / "ChatStorage.sqlite", "whatsapp/ChatStorage.sqlite")
        life = lifekeeper.build(self.root, [])
        self.assertEqual(life.read["text messages"], 6)
        self.assertEqual(life.read["WhatsApp chats"], 4)
        self.assertEqual(life.people["Anna Berg"]["messages"], 5)

    def test_exported_whatsapp_chat_is_not_counted_twice(self):
        (self.root / "WhatsApp Chat with Anna Berg.txt").write_text("10/03/2024, 12:00 - Anna Berg: hey\n", encoding="utf-8")
        (self.root / "WhatsApp Chat with Daniel.txt").write_text("10/03/2024, 12:00 - Daniel: hi\n10/03/2024, 12:01 - Mira: hi\n", encoding="utf-8")
        life = lifekeeper.build(self.root, ["Mira"])
        self.assertEqual(life.people["Anna Berg"]["messages"], 5)
        self.assertEqual(life.people["Daniel"]["messages"], 2)
        self.assertEqual(life.skipped["WhatsApp chats already read from the iPhone's database"], 1)

    def test_originals_are_not_touched(self):
        before = {path: path.read_bytes() for path in self.root.rglob("*") if path.is_file()}
        lifekeeper.build(self.root, [])
        after = {path: path.read_bytes() for path in self.root.rglob("*") if path.is_file()}
        self.assertEqual(before, after)  # no journal files left next to them, nothing changed


def write_backup(folder, device_id, files, encrypted=False, day=datetime(2026, 12, 8, 21, 30)):
    """A made-up iPhone backup: Info.plist, Manifest.plist, Manifest.db, and each file named by the hash of its path."""
    backup = folder / device_id
    backup.mkdir(parents=True)
    (backup / "Info.plist").write_bytes(plistlib.dumps({"Device Name": "Mira's iPhone", "Product Version": "18.2", "Last Backup Date": day}))
    (backup / "Manifest.plist").write_bytes(plistlib.dumps({"IsEncrypted": encrypted, "Date": day}))
    if encrypted:
        return backup
    manifest = sqlite3.connect(backup / "Manifest.db")
    manifest.execute("CREATE TABLE Files (fileID TEXT PRIMARY KEY, domain TEXT, relativePath TEXT, flags INTEGER, file BLOB)")
    for (domain, relative), source in files.items():
        file_id = hashlib.sha1(f"{domain}-{relative}".encode()).hexdigest()
        (backup / file_id[:2]).mkdir(exist_ok=True)
        shutil.copyfile(source, backup / file_id[:2] / file_id)
        manifest.execute("INSERT INTO Files VALUES (?, ?, ?, 1, NULL)", (file_id, domain, relative))
    manifest.commit()
    manifest.close()
    return backup


class Backups(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.base = Path(self.folder.name)
        self.sources = self.base / "sources"
        self.messages = database(self.sources / "sms.db", MESSAGES, messages_rows(), wal=True)  # open: newest rows only in sms.db-wal
        database(self.sources / "AddressBook.sqlitedb", CONTACTS, contacts_rows()).close()
        database(self.sources / "ChatStorage.sqlite", WHATSAPP, whatsapp_rows()).close()
        self.exports = self.base / "exports"
        self.exports.mkdir()

    def tearDown(self):
        self.messages.close()
        sys.modules.pop("iphone_backup_decrypt", None)
        self.folder.cleanup()

    def plain_files(self):
        self.assertTrue((self.sources / "sms.db-wal").is_file())
        return {("HomeDomain", "Library/SMS/sms.db"): self.sources / "sms.db",
                ("HomeDomain", "Library/SMS/sms.db-wal"): self.sources / "sms.db-wal",
                ("HomeDomain", "Library/AddressBook/AddressBook.sqlitedb"): self.sources / "AddressBook.sqlitedb",
                ("AppDomainGroup-group.net.whatsapp.WhatsApp.shared", "ChatStorage.sqlite"): self.sources / "ChatStorage.sqlite"}

    def test_find_and_copy_a_plain_backup(self):
        write_backup(self.base / "Backup", "00008110-000A", self.plain_files())
        found = iphone.backups([self.base / "Backup", self.base / "missing"])
        self.assertEqual([(item["device"], item["ios"], item["day"], item["encrypted"]) for item in found],
                         [("Mira's iPhone", "18.2", "2026-12-08", False)])
        result = iphone.copy_backup(found[0], self.exports, progress=lambda text: None)
        folder = self.exports / "iphone-2026-12"
        self.assertEqual(Path(result["folder"]), folder)
        self.assertEqual(result["copied"], ["WhatsApp", "contacts", "messages"])
        self.assertEqual((result["messages"], result["whatsapp"]), (8, 8))  # the rows still in the journal came along
        self.assertFalse((folder / "sms.db-wal").exists())  # one self-contained file
        self.assertIn("00008110-000A", (folder / iphone.ABOUT).read_text(encoding="utf-8"))
        life = lifekeeper.build(self.exports, [])
        self.assertEqual(life.read["text messages"], 6)
        self.assertEqual(life.people["Anna Berg"]["messages"], 5)
        again = iphone.copy_backup(found[0], self.exports, progress=lambda text: None)  # the same phone, the same month: replaced
        self.assertEqual(Path(again["folder"]), folder)
        self.assertEqual(sorted(path.name for path in self.exports.iterdir()), ["iphone-2026-12"])

    def test_another_phone_in_the_same_month_gets_its_own_folder(self):
        write_backup(self.base / "Backup", "AAAA", self.plain_files())
        write_backup(self.base / "Backup", "BBBB", self.plain_files())
        for backup in iphone.backups([self.base / "Backup"]):
            iphone.copy_backup(backup, self.exports, progress=lambda text: None)
        self.assertEqual(sorted(path.name for path in self.exports.iterdir()), ["iphone-2026-12", "iphone-2026-12-2"])
        self.assertEqual(lifekeeper.build(self.exports, []).read["text messages"], 6)  # the same messages, counted once

    def photo_files(self):
        files = self.plain_files()
        for name, content in (("IMG_0001.HEIC", b"heic"), ("IMG_0002.JPG", b"jpeg"), ("IMG_0003.MOV", b"video")):
            (self.sources / name).write_bytes(content)
            files[("CameraRollDomain", f"Media/DCIM/100APPLE/{name}")] = self.sources / name
        return files

    def test_photos_are_added_once(self):
        write_backup(self.base / "Backup", "00008110-000A", self.photo_files())
        backup = iphone.backups([self.base / "Backup"])[0]
        result = iphone.copy_backup(backup, self.exports, progress=lambda text: None, photos=True)
        folder = self.exports / "iphone-photos" / "00008110"
        self.assertEqual((result["photos"], result["photos_before"]), (2, 0))
        self.assertEqual(sorted(path.name for path in (folder / "100APPLE").iterdir()), ["IMG_0001.HEIC", "IMG_0002.JPG"])  # no video
        self.assertEqual((folder / "100APPLE" / "IMG_0001.HEIC").read_bytes(), b"heic")
        self.assertIn("00008110-000A", (folder / "About these photos.txt").read_text(encoding="utf-8"))
        again = iphone.copy_backup(backup, self.exports, progress=lambda text: None, photos=True)
        self.assertEqual((again["photos"], again["photos_before"]), (0, 2))
        self.assertEqual([path.name for path in self.exports.rglob("*.part")], [])
        without = iphone.copy_backup(backup, self.exports, progress=lambda text: None)
        self.assertIsNone(without["photos"])

    def test_photos_need_room(self):
        write_backup(self.base / "Backup", "00008110-000A", self.photo_files())
        backup = iphone.backups([self.base / "Backup"])[0]
        with mock.patch.object(iphone.shutil, "disk_usage", return_value=types.SimpleNamespace(total=1, used=0, free=1)):
            with self.assertRaisesRegex(iphone.Problem, "free"):
                iphone.copy_backup(backup, self.exports, progress=lambda text: None, photos=True)
        self.assertFalse((self.exports / "iphone-photos" / "00008110" / "100APPLE").exists())

    def test_encrypted_backup(self):
        write_backup(self.base / "Backup", "CCCC", {}, encrypted=True)
        found = iphone.backups([self.base / "Backup"])
        self.assertTrue(found[0]["encrypted"])
        with self.assertRaisesRegex(iphone.Problem, "encrypted"):
            iphone.copy_backup(found[0], self.exports, progress=lambda text: None)
        sources = {"Library/SMS/sms.db": self.sources / "sms.db", "Library/SMS/sms.db-wal": self.sources / "sms.db-wal",
                   "Library/AddressBook/AddressBook.sqlitedb": self.sources / "AddressBook.sqlitedb"}

        class IncorrectPassphraseError(ValueError):
            pass

        class EncryptedBackup:  # stands in for the iphone_backup_decrypt package
            def __init__(self, *, backup_directory, passphrase):
                self.passphrase = passphrase

            def test_decryption(self):
                if self.passphrase != "right":
                    raise IncorrectPassphraseError("Failed to decrypt keys: incorrect passphrase?")

            def extract_file(self, *, relative_path, domain_like=None, output_filename):
                if relative_path not in sources or domain_like != "HomeDomain":
                    raise FileNotFoundError
                shutil.copyfile(sources[relative_path], output_filename)

            def extract_files(self, *, relative_paths_like, domain_like, output_folder, filter_callback):
                assert (relative_paths_like, domain_like) == ("Media/DCIM/%", "CameraRollDomain")
                names = ["Media/DCIM/100APPLE/IMG_0001.HEIC", "Media/DCIM/100APPLE/IMG_0002.MOV", "Media/DCIM/101APPLE/IMG_0003.JPG"]
                for n, relative in enumerate(names):
                    out = filter_callback(file_id="x", domain=domain_like, relative_path=relative, file_plist=None,
                                          output_filename=str(Path(output_folder) / Path(relative).name), n=n, total_files=len(names))
                    if out:
                        Path(out).write_bytes(relative.encode())

        sys.modules["iphone_backup_decrypt"] = types.SimpleNamespace(EncryptedBackup=EncryptedBackup)
        with self.assertRaisesRegex(iphone.Problem, "didn't open"):
            iphone.copy_backup(found[0], self.exports, "wrong", progress=lambda text: None)
        result = iphone.copy_backup(found[0], self.exports, "right", progress=lambda text: None, photos=True)
        self.assertEqual((result["copied"], result["messages"], result["whatsapp"]), (["contacts", "messages"], 8, 0))
        photos = self.exports / "iphone-photos" / "CCCC"
        self.assertEqual(sorted(str(path.relative_to(photos)).replace("\\", "/") for path in photos.rglob("IMG_*")),
                         ["100APPLE/IMG_0001.HEIC", "101APPLE/IMG_0003.JPG"])
        self.assertEqual((result["photos"], result["photos_before"]), (2, 0))
        again = iphone.copy_backup(found[0], self.exports, "right", progress=lambda text: None, photos=True)
        self.assertEqual((again["photos"], again["photos_before"]), (0, 2))
        self.assertEqual([path.name for path in self.exports.rglob("*.part")], [])

    def test_no_backups(self):
        self.assertEqual(iphone.backups([self.base / "nothing here"]), [])


@unittest.skipUnless(pillow_heif, "iPhone photos (.heic) need Pillow and pillow-heif")
class HeicPhotos(unittest.TestCase):
    def test_an_iphone_photo_has_its_date_and_place(self):
        with tempfile.TemporaryDirectory() as folder:
            exif = Image.Exif()
            exif.get_ifd(0x8769)[0x9003] = "2024:03:09 12:00:00"  # when it was taken
            exif.get_ifd(0x8825).update({1: "N", 2: (52.0, 31.0, 12.0), 3: "E", 4: (13.0, 24.0, 18.0)})  # Berlin
            Image.new("RGB", (16, 16), "white").save(Path(folder) / "IMG_0001.HEIC", format="HEIF", exif=exif.tobytes())
            life = lifekeeper.build(folder, [])
        self.assertEqual(life.photos["2024-03"], 1)
        self.assertEqual(list(life.places["2024-03"]), ["Berlin"])


class Downloads(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        base = Path(self.folder.name)
        self.downloads, self.exports = base / "Downloads", base / "exports"
        self.downloads.mkdir()
        self.exports.mkdir()
        self.real_data_folder = collect.data_folder
        collect.data_folder = lambda: base / "app data"  # never the real one

    def tearDown(self):
        collect.data_folder = self.real_data_folder
        self.folder.cleanup()

    def zipped(self, name, members):
        with zipfile.ZipFile(self.downloads / name, "w") as archive:
            for member in members:
                archive.writestr(member, "{}")
        return self.downloads / name

    def test_recognized_by_name_and_by_what_is_inside(self):
        named = {"takeout-20261201T101010Z-001.zip": "google", "facebook-mira-2026-12-01-AbC.zip": "facebook",
                 "instagram-mira-2026-12-01-AbC.zip": "instagram", "twitter-2026-12-01-abc123.zip": "x",
                 "my_spotify_data.zip": "spotify", "Basic_LinkedInDataExport_12-01-2026.zip": "linkedin",
                 "NetflixViewingHistory.csv": "netflix", "goodreads_library_export.csv": "goodreads",
                 "WhatsApp Chat with Anna.zip": "whatsapp", "WhatsApp Chat - Anna.zip": "whatsapp"}
        for name, key in named.items():
            (self.downloads / name).write_bytes(b"")
            self.assertEqual(collect.recognize(self.downloads / name), key, name)
        self.assertEqual(collect.recognize(self.zipped("a1b2c3-2026-12-01.zip", ["conversations.json", "chat.html"])), "chatgpt")
        self.assertEqual(collect.recognize(self.zipped("export (1).zip", ["Takeout/Keep/note.json"])), "google")
        self.assertEqual(collect.recognize(self.zipped("data.zip", ["Spotify Extended Streaming History/Streaming_History_Audio_2024.json"])), "spotify")
        self.assertIsNone(collect.recognize(self.zipped("holiday photos.zip", ["IMG_0001.jpg"])))
        telegram = self.downloads / "Telegram Desktop" / "DataExport_2026-12-01"
        telegram.mkdir(parents=True)
        (telegram / "result.json").write_text("{}", encoding="utf-8")
        self.assertEqual(collect.recognize(telegram), "telegram")

    def test_waiting_and_moving(self):
        takeout = self.zipped("takeout-20261201T101010Z-001.zip", ["Takeout/Keep/note.json"])
        (self.downloads / "takeout-20261201T101010Z-002.zip.crdownload").write_bytes(b"partial")
        (self.downloads / "invoice.pdf").write_bytes(b"%PDF")
        found = collect.waiting(self.downloads)
        self.assertEqual([(item["key"], item["downloading"]) for item in found], [("google", False), ("google", True)])
        with self.assertRaisesRegex(ValueError, "still downloading"):
            collect.move(found[1]["path"], self.exports, self.downloads)
        with self.assertRaisesRegex(ValueError, "Downloads"):
            collect.move(self.exports / "x.zip", self.exports, self.downloads)
        with self.assertRaisesRegex(ValueError, "doesn't look like an export"):
            collect.move(self.downloads / "invoice.pdf", self.exports, self.downloads)
        stamp = datetime(2026, 12, 3, 12).timestamp()
        os.utime(takeout, (stamp, stamp))
        moved = collect.move(takeout, self.exports, self.downloads)
        self.assertEqual(moved, self.exports / "google-2026-12" / "takeout-20261201T101010Z-001.zip")
        self.assertFalse(takeout.exists())
        again = self.zipped("takeout-20261201T101010Z-001.zip", ["Takeout/Keep/note.json"])  # the same name a second time
        os.utime(again, (stamp, stamp))
        self.assertEqual(collect.move(again, self.exports, self.downloads).name, "takeout-20261201T101010Z-001 (2).zip")
        arrived = {service["key"]: service["arrived"] for service in collect.services()}
        self.assertEqual(arrived["google"], time.strftime("%Y-%m-%d"))

    def test_moving_to_another_drive(self):
        takeout = self.zipped("takeout-20261201T101010Z-001.zip", ["Takeout/Keep/note.json"])
        telegram = self.downloads / "Telegram Desktop" / "DataExport_2026-12-01"
        (telegram / "chats").mkdir(parents=True)
        (telegram / "result.json").write_text("{}", encoding="utf-8")
        real = collect.same_drive
        collect.same_drive = lambda a, b: False  # as if the exports folder were on another drive: copied, then removed
        try:
            moved = collect.move(takeout, self.exports, self.downloads)
            folder = collect.move(telegram, self.exports, self.downloads)
        finally:
            collect.same_drive = real
        self.assertTrue(moved.is_file() and zipfile.is_zipfile(moved))
        self.assertTrue((folder / "result.json").is_file() and (folder / "chats").is_dir())
        self.assertFalse(takeout.exists() or telegram.exists())
        self.assertEqual([path.name for path in self.exports.rglob("*.part")], [])

    def test_the_same_export_is_not_moved_twice_at_once(self):
        takeout = self.zipped("takeout-20261201T101010Z-001.zip", ["Takeout/Keep/note.json"])
        collect.MOVING.add(str(takeout))
        try:
            self.assertTrue(collect.waiting(self.downloads)[0]["moving"])
            with self.assertRaisesRegex(ValueError, "already being moved"):
                collect.move(takeout, self.exports, self.downloads)
        finally:
            collect.MOVING.discard(str(takeout))
        self.assertTrue(collect.move(takeout, self.exports, self.downloads).is_file())

    def test_asked_is_remembered(self):
        collect.mark_asked("spotify")
        self.assertEqual({s["key"]: s["asked"] for s in collect.services()}["spotify"], time.strftime("%Y-%m-%d"))
        collect.mark_asked("spotify", False)
        self.assertIsNone({s["key"]: s["asked"] for s in collect.services()}["spotify"])

    def test_every_service_has_a_way(self):
        for service in collect.SERVICES:
            self.assertTrue(service["how"] and service["wait"], service["key"])
            self.assertTrue(service["url"] is None or service["url"].startswith("https://"), service["key"])
            self.assertNotIn("\u2014", service["how"])  # no em dashes


if __name__ == "__main__":
    unittest.main()
