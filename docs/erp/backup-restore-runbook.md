# Local ERP logical backup and restore

Phase15,22 October2026. Operator-only synthetic local drill. This does not configure production, destructive restore, scheduled backup or deployment. Never use `erp:reset` or bootstrap to perform recovery. No command below overwrites or drops a database or existing file.

## Preconditions and commands

Run at repository root with existing ignored local infrastructure state, local writable replica-set primary27028 and the protected private-file root. Stop synthetic mutations/workers for a deliberately quiescent backup if a cross-store recovery point is needed. Database rows are captured in a snapshot transaction, but files are a separate store: referenced files are integrity-checked and any unexpected change/missing ordinary attachment fails the archive. This is not an atomic multi-store production snapshot or oplog backup. Never print the state, connection URI, key or archive contents into chat/logs.

```powershell
pnpm --filter @scott/erp backup:drill
# Optional populated synthetic history (same isolated local instance only):
pnpm --filter @scott/erp backup:drill scott_erp_test_identity
# Independent recovery from an existing exact archive UUID, no source DB reads:
pnpm --filter @scott/erp backup:restore f40d4866-1ee7-413b-a76c-7b792f97124a
```

Only source `scott_erp_demo` or `scott_erp_test_identity` is accepted. Restore always generates a new unpredictable `scott_erp_test_restore_<uuidhex>` database and fresh private output directory, refusing an existing populated target. Admin/operator credentials stay in ignored state; runtime credentials cannot inspect/modify the restored DB. Scripts do not repoint the application, copy roles to the runtime user or contact an external server. The restored DB is not an active ERP environment.

## What is saved and verified

The drill snapshots every non-system collection, lossless BSON EJSON, canonical SHA256 for every collection and all index definitions. It records referenced ordinary learning/communications/expense/legacy protected objects plus still-live generated report files, with size and digest. Expired generated caches are deliberately excluded, while their immutable academic snapshots/job/artifact metadata and ordinary attachments are retained. This distinction prevents expired disposable PDFs from bloating a backup; it never authorizes academic/finance/audit deletion. Maximum100000documents/collection,50MiB/file and100MiB plaintext archive; exceeding a bound stops instead of truncating.

Archive is compressed and AES256GCM authenticated with a fresh random key. A deliberate ciphertext tamper must be rejected. Ignored `.local/erp/restore-drills/<run>` contains `backup.aes`, private `restore-key.txt`, metadata evidence and restored files. Directory/file modes restrict access; Windows directory inheritance is removed and current SID/System granted access. No archive or key is committed. **The local drill keeps its key beside the archive under this ACL. Live backup requires separately approved key custody, independent storage and tested key-loss recovery.** Copying only backup.aes does not preserve recoverability.

Restore decrypts/authenticates before insertion, revalidates schema/source/object paths/digests and inserts into the fresh target. All collection hashes are compared before restoring TTL indexes, because TTL may legitimately remove expired operational records afterwards. Index definitions are restored and every restored file's digest/size checked. The independent recovery command reads only the existing archive/key and new target; it does not fetch records/files from the source DB. It validates SyntheticLocal entities and `.test`/`.invalid` users before admitting content.

## Executed evidence

| Drill                                        | Archive / run UUID                   | Verified result                                                                                                                                                                                      |
| -------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Demo snapshot+fresh restore                  | 2209ba34-7233-4287-902f-a04397bafebd | 73collections,29documents,91indexes,0referenced files; tamper rejected; runtime cross-DB access denied; zero overwrites/deletions. Demo is sparse, not presented as populated academic evidence.     |
| Populated test snapshot+fresh restore        | f40d4866-1ee7-413b-a76c-7b792f97124a | 73collections,89335documents,91indexes,957files/32161052bytes;76expired generated objects excluded, metadata retained;14039152byte encrypted archive; full hashes, tamper and runtime denial passed. |
| Independent restore of that existing archive | 6d771854-d607-4a11-8dda-89e3b696ae98 | 73collections/89335documents/91indexes/957files, identical32161052file bytes; sourceDatabaseRead=false; zero overwrites/deletions.                                                                   |

Private logs: `.local/erp/phase15-restore-history.log`, `phase15-independent-restore.log`; evidence is private, metadata summary above is safe to track. Failed early drills are retained too. They exposed EJSON numeric wrapper comparison, legitimately expired report files and archive bounds; corrected type-safe byte comparison and generated-expiry selection, never discarded ordinary records to make the drill pass. Restore outputs and failed-target databases remain for review; cleanup needs explicit destructive-action authorization.

## Operational response and live gates

Phase17,25October2026 added a populated demo drill: d39e901d-92be-4778-8d77-cdb2467edbcc,73collections/343documents/91indexes/1generated private file356883bytes. Ciphertext tamper rejected, runtime cross-DB denied, digests verified, zero source overwrites/database deletes. Independent recovery fc7af4f6-b951-4983-a477-37bf162c1139 reads that archive only (sourceDatabaseRead=false) into another fresh target, same counts/files. Both targets/keys/archives retained privately; no reset/cutover. See prompt-17-validation.md. Earlier sparse demo29document evidence remains historical, not current populated proof.

On failure retain the archive/key and metadata; report only sanitized stage/code. Do not retry into a previous target, bypass digest/authentication or widen runtime privileges. Correct the cause and use a new run. Confirm source service health and that the website/ERP normal DB remain selected. Before any actual recovery cutover, an authorized operator must review consistency, exact money, immutable publications/audit, current auth/delegation/session revocation, private attachment ACLs, application schema compatibility and target connection credentials. This drill verifies reconstructed storage, not application UAT on a promoted restore.

Live gates: approved retention and lawful data scope; encrypted off-host/offline copies; separate key custodians; RPO/RTO and PITR/oplog requirements; replica-set recovery; quiesced DB/file snapshot strategy; periodic independent restores; least-privilege audited operator access; disaster/failover runbooks and institutional sign-off. No production backup guarantee, performance SLA or deletion policy is claimed.
