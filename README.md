# IT Asset Agreement Automator (AssetFill)

A client-side web and desktop application for generating, customizing, bulk-processing, and electronically signing IT Asset Agreements (*Receipt for Company Property*).

**Live App (GitHub Pages):** https://shankarprasadtn.github.io/automated-it-asset-forms/

---

## Key Features

1. **Agreement Templates (`1. Template`)**
   - Built-in templates for **Laptop**, **Desktop**, and **MacBook** agreements.
   - Dynamic `{{Placeholder}}` detection and import support for `.docx`, `.pdf`, `.txt`, and `.md` templates.
2. **Data Source & Replacement Tracking (`2. Data Source`)**
   - Upload `.xlsx`, `.xls`, or `.csv` files (via SheetJS) or copy-paste directly from Excel.
   - Dedicated **Spare / Replacement Laptop Details** (*Collected by user* and *Returned to TSG*) with include/exclude toggles.
3. **Smart Column Mapping (`3. Mapping`)**
   - Auto-matches spreadsheet columns to template placeholders, including **Power Adapter** tagging (`{{Power_Adapter}}`).
4. **Record Editing & Laptop Make/Model Selection (`4. Edit Record`)**
   - Paired **Make** (`Lenovo` / `Dell`) and **Model** dropdowns for the Laptop template:
     - **Lenovo:**
       - `ThinkPad T14 Gen6 R7_PRO_ 32G 1T 11D`
       - `ThinkPad T14 Gen4 R7_PRO_ 32G 1T 11D`
       - `ThinkPad T14 Gen5 R7_PRO 32G 1T 11P`
       - `ThinkPad T14 Gen3 R7_PRO 32G 512G 11D`
     - **Dell:**
       - `Dell Pro 14 XCTO Base Laptop`
   - Includes an `Other / Custom Model...` fallback for imported spreadsheets.
5. **E-Signature Email Automation & Employee Signing Portal**
   - Extracts Employee Number and auto-generates `<employeenumber>@ups.com`.
   - Generates a self-contained `#esign=...` **Employee Signing Portal** link so employees can review, acknowledge, electronically sign, and download/return a signed PDF or signed verification link to TSG.
   - Supports client-side **PDF generation** (`html2pdf.js`), `mailto:` dispatch, and optional **Webhook / Power Automate** `POST` JSON integration with Base64 `.pdf` attachments.
6. **Print & Bulk Export**
   - Print/Save PDF for single or bulk records, export Markdown, or download all agreements as a `.zip` archive.

---

## Running Locally

### Option 1: Browser (Static)
Open `index.html` via any local HTTP server (e.g., `python -m http.server 8000`) and navigate to `http://localhost:8000`.

### Option 2: Desktop App (`pywebview`)
```bash
pip install -r requirements.txt
python app.py
```

---

## Future Requirements & Roadmap

- **Automated Backend / Power Automate Integration:**
  - Connect a Microsoft Power Automate HTTP trigger (or Microsoft Graph API / SMTP relay) to the E-Signature Webhook URL so outbound e-signature emails and inbound `_SIGNED.pdf` copies are sent and archived automatically without manual `mailto:` steps.
- **Centralized Signature Tracking:**
  - Persist e-signature status (`Pending`, `Sent`, `E-Signed`, timestamps) to SharePoint / Dataverse / a lightweight backend instead of session memory.
- **Configurable Hardware Catalog:**
  - Allow admins to add/edit Laptop Makes, Models, and Power Adapter specs from the UI (persisted in `localStorage` or JSON config) without editing `app.js`.
- **Role-Based / Multi-Region Templates:**
  - Support region-specific TSG return emails and legal/IUSC policy sections per region.
- **Automated End-to-End Tests:**
  - Add Playwright/browser tests covering Excel import, Power Adapter mapping, Make/Model dropdowns, PDF export, and `#esign=` portal signing.
