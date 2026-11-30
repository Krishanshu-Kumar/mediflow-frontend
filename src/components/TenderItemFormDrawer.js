"use client";

import { Offcanvas } from "react-bootstrap";
import { useFormik } from "formik";
import * as Yup from "yup";
import { FiAlignLeft, FiBox, FiHash, FiInfo, FiLock, FiPackage, FiTag, FiX } from "react-icons/fi";
import { FaGavel } from "react-icons/fa";
import SelectField from "@/components/SelectField";
import { Field } from "@/components/TenantFormDrawer";

// Codes from the backend's tender_item_type master codes.
const ITEM_TYPE_OPTIONS = [
  { value: 5001, label: "Medicine" },
  { value: 5002, label: "Equipment" },
];

// Backend: quantity is > 0 with at most 3 decimal places and 12 digits in total.
const MAX_QUANTITY = 999999999.999;

// Field rules match the backend's create (POST) and update (PUT) item rules.
const itemSchema = Yup.object({
  itemTypeCode: Yup.number()
    .oneOf(
      ITEM_TYPE_OPTIONS.map((option) => option.value),
      "Pick Medicine or Equipment.",
    )
    .required("Type is required!"),
  name: Yup.string()
    .trim()
    .min(1, "Name is required!")
    .max(255, "Use at most 255 characters.")
    .required("Name is required!"),
  description: Yup.string(), // no length limit
  quantity: Yup.number()
    .typeError("Quantity must be a number.")
    .moreThan(0, "Quantity must be greater than 0.")
    .max(MAX_QUANTITY, "Quantity can be at most 999999999.999.")
    .test("decimals", "Use at most 3 decimal places.", (value) => {
      if (value == null) return true;
      const [, fraction = ""] = String(value).split(".");
      return !/e/i.test(String(value)) && fraction.length <= 3;
    })
    .required("Quantity is required!"),
  unit: Yup.string()
    .trim()
    .min(1, "Unit is required!")
    .max(50, "Use at most 50 characters.")
    .required("Unit is required!"),
});

/**
 * Right-side panel for adding a tender item (`item` null) or editing one. `onSave(values)` does
 * the API call and resolves true when it worked, which closes the panel.
 */
export default function TenderItemFormDrawer({ show, item, tenderLabel, saving, onHide, onSave }) {
  const isEdit = Boolean(item);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      itemTypeCode: item?.item_type_code ?? "",
      name: item?.name ?? "",
      description: item?.description ?? "",
      quantity: item?.quantity != null ? String(Number(item.quantity)) : "",
      unit: item?.unit ?? "",
    },
    validationSchema: itemSchema,
    onSubmit: async (values) => {
      const description = values.description.trim();
      const saved = await onSave({
        itemTypeCode: Number(values.itemTypeCode),
        name: values.name.trim(),
        // On edit, null clears the description; on add an empty one is just left out.
        description: description || (isEdit ? null : undefined),
        quantity: Number(values.quantity),
        unit: values.unit.trim(),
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
            <h2 className="mf-filter-panel-title">{isEdit ? "Edit Item" : "Add Item"}</h2>
            <p className="mf-tenant-form-subtitle">
              {isEdit ? `Update ${item.item_no} in ${tenderLabel}.` : `Add an item to ${tenderLabel}.`}
            </p>
          </div>
          <button type="button" className="mf-filter-close" onClick={onHide} aria-label="Close">
            <FiX size={18} />
          </button>
        </div>

        <div className="mf-filter-panel-body">
          <div className="mf-field-group">
            <div className="mf-field is-locked" title="The tender is picked on the Items page.">
              <span className="mf-field-icon">
                <FaGavel size={16} />
              </span>
              <div className="mf-field-body">
                <input
                  id="item-tender"
                  type="text"
                  className="mf-field-input"
                  placeholder=" "
                  value={tenderLabel ?? ""}
                  disabled
                  readOnly
                />
                <label htmlFor="item-tender" className="mf-field-label">
                  Tender
                </label>
              </div>
              <span className="mf-field-lock">
                <FiLock size={12} />
                Locked
              </span>
            </div>
            <p className="mf-locked-note">
              <FiInfo size={13} />
              <span>
                {isEdit ? "An item can't be moved to another tender." : "To add to another tender, pick it on the Items page."}
              </span>
            </p>
          </div>
          <SelectField
            id="item-type"
            label="Type"
            required
            icon={<FiBox size={17} />}
            options={ITEM_TYPE_OPTIONS}
            value={formik.values.itemTypeCode === "" ? undefined : formik.values.itemTypeCode}
            onChange={(value) => formik.setFieldValue("itemTypeCode", value)}
            // Closing the menu right after a pick fires blur with the old value; don't validate then.
            onBlur={() => formik.setFieldTouched("itemTypeCode", true, false)}
            error={formik.touched.itemTypeCode || formik.submitCount > 0 ? formik.errors.itemTypeCode : undefined}
          />
          <Field id="item-name" name="name" label="Name" required icon={<FiPackage size={17} />} formik={formik} maxLength={255} />
          <Field id="item-description" name="description" label="Description" icon={<FiAlignLeft size={17} />} formik={formik} />
          <Field id="item-quantity" name="quantity" label="Quantity" type="number" min={0} required icon={<FiHash size={17} />} formik={formik} hint="Greater than 0, up to 999999999.999 (3 decimal places)" />
          <Field id="item-unit" name="unit" label="Unit" required icon={<FiTag size={17} />} formik={formik} maxLength={50} hint="e.g. box, strip, piece" />
        </div>

        <div className="mf-tenant-form-footer">
          <button type="button" className="mf-page-card-btn" onClick={onHide}>
            Cancel
          </button>
          <button type="submit" className="mf-page-card-btn mf-page-card-btn--add" disabled={saving}>
            {isEdit ? "Save Changes" : "Add Item"}
          </button>
        </div>
      </form>
    </Offcanvas>
  );
}
