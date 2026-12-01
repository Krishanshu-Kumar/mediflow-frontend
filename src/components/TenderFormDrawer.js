"use client";

import { useRef, useState } from "react";
import { Offcanvas } from "react-bootstrap";
import { useFormik } from "formik";
import * as Yup from "yup";
import { FiAlertCircle, FiAlignLeft, FiCalendar, FiCheckCircle, FiHash, FiInfo, FiLock, FiType, FiUploadCloud, FiUsers, FiX } from "react-icons/fi";
import { FaFilePdf } from "react-icons/fa";
import { Field } from "@/components/TenantFormDrawer";

// Earliest pre-bid meeting allowed when adding: the start of tomorrow (today and the past are locked).
const startOfTomorrow = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + 1);
  return date;
};

// The past-date rule only applies when adding; an existing tender's meeting may already be over.
const tenderSchema = (isEdit) => Yup.object({
  title: Yup.string().trim().max(255, "Keep the title under 255 characters.").required("Title is required!"),
  description: Yup.string(),
  preBidMeetingAt: isEdit
    ? Yup.string()
    : Yup.string().test(
        "future",
        "Pre-bid meeting must be from tomorrow onwards.",
        (value) => !value || new Date(value) >= startOfTomorrow(),
      ),
  pdfFile: Yup.mixed().test("pdf", function check(file) {
    const message = pdfError(file);
    return message ? this.createError({ message }) : true;
  }),
  deadline: Yup.string().test(
    "after-pre-bid",
    "Deadline must be after the pre-bid meeting.",
    function check(value) {
      const { preBidMeetingAt } = this.parent;
      return !value || !preBidMeetingAt || new Date(value) > new Date(preBidMeetingAt);
    },
  ),
});

const MAX_PDF_BYTES = 5 * 1024 * 1024;

// Returns an error message for a chosen file, or null when it's fine.
const pdfError = (file) => {
  if (!file) return null;
  if (!file.name.toLowerCase().endsWith(".pdf")) return "Only PDF files are allowed.";
  if (file.size > MAX_PDF_BYTES) return "The PDF must be 5 MB or smaller.";
  return null;
};

const formatSize = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

// ISO datetime from the API -> "YYYY-MM-DDTHH:mm" in local time, for a datetime-local input.
const toLocalInput = (iso) => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// datetime-local input value (local time) -> ISO string for the API, or null when empty.
const toIso = (local) => (local ? new Date(local).toISOString() : null);

// Read-only field with a "Locked" badge, as on the other edit drawers.
function LockedField({ id, label, value, icon, title }) {
  return (
    <div className="mf-field is-locked" title={title}>
      <span className="mf-field-icon">{icon}</span>
      <div className="mf-field-body">
        <input id={id} type="text" className="mf-field-input" placeholder=" " value={value ?? ""} disabled readOnly />
        <label htmlFor={id} className="mf-field-label">
          {label}
        </label>
      </div>
      <span className="mf-field-lock">
        <FiLock size={12} />
        Locked
      </span>
    </div>
  );
}

/**
 * Right-side panel for adding a tender (`tender` null) or editing one. The tenant is the one
 * picked on the page. `onSave(values)` does the API call and resolves true when it worked,
 * which closes the panel.
 */
export default function TenderFormDrawer({ show, tender, tenantLabel, saving, onHide, onSave }) {
  const isEdit = Boolean(tender);
  const fileInput = useRef(null);
  const [dragging, setDragging] = useState(false);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      title: tender?.title ?? "",
      description: tender?.description ?? "",
      preBidMeetingAt: toLocalInput(tender?.pre_bid_meeting_at),
      deadline: toLocalInput(tender?.deadline),
      pdfFile: null,
    },
    validationSchema: tenderSchema(isEdit),
    onSubmit: async (values) => {
      const description = values.description.trim();
      const preBidMeetingAt = toIso(values.preBidMeetingAt);
      const deadline = toIso(values.deadline);
      const saved = await onSave({
        title: values.title.trim(),
        // On edit an empty value is sent so it's cleared; on add it's just left out.
        description: description || (isEdit ? "" : undefined),
        preBidMeetingAt: preBidMeetingAt ?? (isEdit ? null : undefined),
        deadline: deadline ?? (isEdit ? null : undefined),
        // Optional; on edit, leaving it empty keeps the current PDF.
        pdfFile: values.pdfFile ?? undefined,
      });
      if (saved) onHide();
    },
  });

  const chosen = formik.values.pdfFile;
  const choosePdf = (file) => {
    if (!file) return;
    formik.setFieldValue("pdfFile", file);
    formik.setFieldTouched("pdfFile", true, false);
  };

  return (
    <Offcanvas
      show={show}
      onHide={onHide}
      onExited={() => formik.resetForm()}
      placement="end"
      className="mf-tenant-drawer"
    >
      <form className="mf-tenant-form" onSubmit={formik.handleSubmit} noValidate>
        <div className="mf-filter-panel-header">
          <div>
            <h2 className="mf-filter-panel-title">{isEdit ? "Edit Tender" : "Add Tender"}</h2>
            <p className="mf-tenant-form-subtitle">
              {isEdit ? `Update ${tender.reference_no}` : "Create a new tender"}
              {tenantLabel ? ` in ${tenantLabel}` : ""}.
            </p>
          </div>
          <button type="button" className="mf-filter-close" onClick={onHide} aria-label="Close">
            <FiX size={18} />
          </button>
        </div>

        <div className="mf-filter-panel-body">
          <div className="mf-field-group">
            <input
              ref={fileInput}
              id="tender-pdf"
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={(event) => {
                choosePdf(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <div className="mf-upload-heading">
              <span>
                Tender document <span className="mf-upload-optional">Optional</span>
              </span>
              <span className="mf-upload-rule">PDF · up to 5 MB</span>
            </div>
            {chosen || tender?.pdf_filename ? (
              <div className={`mf-upload-file${formik.errors.pdfFile ? " is-invalid" : ""}`}>
                <span className="mf-upload-file-icon">
                  <FaFilePdf size={22} />
                </span>
                <div className="mf-upload-file-info">
                  <div className="mf-upload-file-name" title={chosen?.name ?? tender.pdf_filename}>
                    {chosen?.name ?? tender.pdf_filename}
                  </div>
                  <div className="mf-upload-file-meta">
                    {chosen ? (
                      <>
                        {formatSize(chosen.size)} · <span className="mf-upload-new">Ready to upload</span>
                      </>
                    ) : (
                      <>
                        <FiCheckCircle size={12} /> Attached
                      </>
                    )}
                  </div>
                </div>
                <button type="button" className="mf-upload-action" onClick={() => fileInput.current?.click()}>
                  {chosen || tender?.pdf_filename ? "Replace" : "Choose"}
                </button>
                {chosen && (
                  <button
                    type="button"
                    className="mf-upload-remove"
                    onClick={() => formik.setFieldValue("pdfFile", null)}
                    aria-label="Remove chosen file"
                  >
                    <FiX size={16} />
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                className={`mf-upload-drop${dragging ? " is-dragging" : ""}${formik.errors.pdfFile ? " is-invalid" : ""}`}
                onClick={() => fileInput.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  choosePdf(event.dataTransfer.files?.[0]);
                }}
              >
                <span className="mf-upload-drop-icon">
                  <FiUploadCloud size={24} />
                </span>
                <span className="mf-upload-drop-title">
                  Drag &amp; drop a PDF here, or <span className="mf-upload-browse">browse</span>
                </span>
                <span className="mf-upload-drop-sub">Tender notice, specifications or terms</span>
              </button>
            )}
            {formik.errors.pdfFile && (
              <p className="mf-upload-error">
                <FiAlertCircle size={13} />
                {formik.errors.pdfFile}
              </p>
            )}
          </div>
          {isEdit && (
            <div className="mf-field-group">
              <LockedField
                id="tender-reference"
                label="Reference No"
                value={tender.reference_no}
                icon={<FiHash size={17} />}
                title="The reference number is generated and can't be changed."
              />
              <p className="mf-locked-note">
                <FiInfo size={13} />
                <span>Reference number can&apos;t be changed.</span>
              </p>
            </div>
          )}
          <Field id="tender-title" name="title" label="Title" required icon={<FiType size={17} />} formik={formik} maxLength={255} />
          <Field id="tender-description" name="description" label="Description" icon={<FiAlignLeft size={17} />} formik={formik} />
          <Field
            id="tender-pre-bid"
            name="preBidMeetingAt"
            label="Pre-bid meeting"
            type="datetime-local"
            // When adding, the picker starts at tomorrow 00:00.
            min={isEdit ? undefined : toLocalInput(startOfTomorrow().toISOString())}
            icon={<FiUsers size={17} />}
            formik={formik}
            hint={isEdit ? undefined : "From tomorrow onwards"}
          />
          <Field
            id="tender-deadline"
            name="deadline"
            label="Deadline"
            type="datetime-local"
            min={formik.values.preBidMeetingAt || undefined}
            icon={<FiCalendar size={17} />}
            formik={formik}
            hint="Must be after the pre-bid meeting"
          />
        </div>

        <div className="mf-tenant-form-footer">
          <button type="button" className="mf-page-card-btn" onClick={onHide}>
            Cancel
          </button>
          <button type="submit" className="mf-page-card-btn mf-page-card-btn--add" disabled={saving}>
            {isEdit ? "Save Changes" : "Add Tender"}
          </button>
        </div>
      </form>
    </Offcanvas>
  );
}
