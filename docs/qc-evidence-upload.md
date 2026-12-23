# QC Checklist evidence upload

The dashboard first submits the existing `save` action with checklist fields and no files. It then uses two JSON actions on the same authenticated endpoint, `POST /api/sites/{projectId}/qc-checklists`, with the existing site permissions.

- `prepare_evidence` accepts `qc_id`, `file_name`, `file_size` in bytes and `mime_type`. It returns `file_id` and a short-lived Drive `upload_url`. The browser PUTs the file bytes to that URL.
- `confirm_evidence` accepts `qc_id` and `file_id`. It returns `success` and the updated checklist in `data` after verifying the uploaded file's owner, size and MIME type and attaching it to the checklist. Confirming an attached ID again returns success.

The browser resizes photos proportionally and encodes them as WebP. PDFs retain their original bytes. Upload status is shown per file. Existing clients that pass `evidence_uploads` on save retain their existing behavior.

The save action also returns the saved checklist in `data`. The dashboard applies both responses to its current list without waiting for a separate refresh.

For the first selected file, the dashboard can convert the file and request its
upload session as soon as the file is selected. If the session is stale or
preparation fails, it requests a fresh session during save. It sends file bytes only
after the save succeeds. In Sheets mode, confirmation validates the QC table
headers and repairs that table if needed before writing.

For a failed inspection item, the dashboard offers camera or photo library on
supported mobile devices. It queues images with the selected row and saves the
checklist before opening the upload session. For example, a request body is
`{"action":"prepare_evidence","qc_id":"QC-EXAMPLE","item_id":"QCI-001","file_name":"inspection.webp","file_size":1024,"mime_type":"image/webp"}`.

The optional `item_id` requires WebP and an existing item with result `fail` in
that checklist. Invalid upload parameters return HTTP 400 and an item that is
missing or no longer failed returns HTTP 409. The server creates or reuses
`QC Checklists/ตรวจไม่ผ่าน` in the site's Drive folder. Confirmation uses the
item ID stored with the Drive session and records it in the checklist's
`evidence_files_json`, so the dashboard can link the photo from that row.
