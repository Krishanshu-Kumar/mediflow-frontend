"use client";

import { Offcanvas } from "react-bootstrap";
import { useFormik } from "formik";
import * as Yup from "yup";
import { FiAlignLeft, FiCalendar, FiHash, FiInfo, FiLock, FiType, FiUsers, FiX } from "react-icons/fi";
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
  deadline: Yup.string().test(
    "after-pre-bid",
    "Deadline must be after the pre-bid meeting.",
    function check(value) {
      const { preBidMeetingAt } = this.parent;
      return !value || !preBidMeetingAt || new Date(value) > new Date(preBidMeetingAt);
    },
  ),
});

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

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      title: tender?.title ?? "",
      description: tender?.description ?? "",
      preBidMeetingAt: toLocalInput(tender?.pre_bid_meeting_at),
      deadline: toLocalInput(tender?.deadline),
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
      });
      if (saved) onHide();
    },
  });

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
