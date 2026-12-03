"use client";

import { useFormik } from "formik";
import * as Yup from "yup";
import {
  FiAlertCircle,
  FiBriefcase,
  FiCalendar,
  FiCheck,
  FiFileText,
  FiGlobe,
  FiHash,
  FiHome,
  FiMail,
  FiMap,
  FiMapPin,
  FiNavigation,
  FiPackage,
  FiPhone,
  FiPlusSquare,
  FiShield,
  FiUser,
} from "react-icons/fi";
import { useCreateVendor } from "@/api/vendor/vendorApi";
import AdminShell from "@/components/AdminShell";
import Loader from "@/components/Loader";
import PageCard from "@/components/PageCard";
import { Field } from "@/components/TenantFormDrawer";
import { useToast } from "@/components/ToastProvider";
import { getBreadcrumbs } from "@/const/navigation";

const FORM_ID = "vendor-form";

// The same limits and patterns as the backend's VendorCreate schema.
const text = (label, max) => Yup.string().trim().max(max, `Keep the ${label} under ${max} characters.`);
const required = (label, max) => text(label, max).required(`${label[0].toUpperCase()}${label.slice(1)} is required!`);

const vendorSchema = Yup.object({
  name: required("vendor name", 255),
  contactPerson: required("contact person", 255),
  email: required("email", 255).matches(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter a valid email address."),
  phone: required("phone", 20).matches(/^\+?[0-9 ()-]{6,}$/, "Enter a valid phone number (at least 6 digits)."),
  address: required("address", 1000),
  city: required("city", 100),
  state: text("state", 100),
  postalCode: text("postal code", 20),
  country: Yup.string()
    .trim()
    .matches(/^[A-Za-z]{2}$/, "Use the 2-letter country code, e.g. IN.")
    .required("Country is required!"),
  taxId: text("tax ID", 50),
  suppliesMedicine: Yup.boolean().test("supplies", "Pick at least one supply type.", function check(value) {
    return value || this.parent.suppliesEquipment;
  }),
  suppliesEquipment: Yup.boolean(),
  // The drug license is only asked for (and required) when the vendor supplies medicine.
  drugLicenseNo: text("license number", 100).when("suppliesMedicine", {
    is: true,
    then: (schema) => schema.required("Drug license number is required!"),
  }),
  drugLicenseExpiry: Yup.string().when("suppliesMedicine", {
    is: true,
    then: (schema) => schema.required("Drug license expiry is required!"),
  }),
});

const EMPTY_VENDOR = {
  name: "",
  contactPerson: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
  taxId: "",
  suppliesMedicine: false,
  suppliesEquipment: false,
  drugLicenseNo: "",
  drugLicenseExpiry: "",
};

const SUPPLY_OPTIONS = [
  { name: "suppliesMedicine", label: "Medicine", hint: "Drugs and consumables. Needs a drug license.", icon: FiPlusSquare },
  { name: "suppliesEquipment", label: "Equipment", hint: "Medical equipment and devices.", icon: FiPackage },
];

// The form's sections, with the fields each one needs before it counts as complete.
const SECTIONS = {
  details: {
    title: "Vendor details",
    description: "Who they are and how to reach them",
    icon: FiBriefcase,
    tone: "blue",
    required: () => ["name", "contactPerson", "email", "phone"],
  },
  address: {
    title: "Address",
    description: "Where the business is registered",
    icon: FiMapPin,
    tone: "teal",
    required: () => ["address", "city", "country"],
  },
  supplies: {
    title: "Supplies and licensing",
    description: "What they sell and the numbers that prove it",
    icon: FiShield,
    tone: "violet",
    // "suppliesMedicine" stands for the "pick at least one" rule.
    required: (values) =>
      values.suppliesMedicine
        ? ["suppliesMedicine", "drugLicenseNo", "drugLicenseExpiry"]
        : ["suppliesMedicine"],
  },
};

// How many of a section's required fields are filled in and valid.
function sectionProgress(section, values, errors) {
  const keys = section.required(values);
  const done = keys.filter((key) => {
    const filled =
      key === "suppliesMedicine" ? values.suppliesMedicine || values.suppliesEquipment : values[key].trim() !== "";
    return filled && !errors[key];
  }).length;
  return { done, total: keys.length };
}

const initials = (name) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

// One card of the form: icon, heading, and a counter that turns into a tick when complete.
function Section({ section, progress, children }) {
  const { title, description, icon: Icon, tone } = section;
  const complete = progress.done === progress.total;
  return (
    <section className={`mf-vendor-section is-${tone}`} aria-label={title}>
      <header className="mf-vendor-section-head">
        <span className="mf-vendor-section-icon">
          <Icon size={18} />
        </span>
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
        <span className={`mf-vendor-count${complete ? " is-done" : ""}`}>
          {complete && <FiCheck size={12} strokeWidth={3} />}
          {complete ? "Complete" : `${progress.done} of ${progress.total}`}
        </span>
      </header>
      {children}
    </section>
  );
}

// Live summary beside the form: how the vendor will look and what is still missing.
function Summary({ values, progress, done, total }) {
  const name = values.name.trim();
  const place = [values.city.trim(), values.country.trim().toUpperCase()].filter(Boolean).join(", ");
  const supplies = SUPPLY_OPTIONS.filter((option) => values[option.name]);
  const percent = Math.round((done / total) * 100);
  const contacts = [
    [FiUser, values.contactPerson, "Contact person"],
    [FiMail, values.email, "Email"],
    [FiPhone, values.phone, "Phone"],
    [FiMapPin, place, "Location"],
  ];

  return (
    <aside className="mf-vendor-summary" aria-label="Registration summary">
      <div className="mf-vendor-summary-head">
        <span className="mf-vendor-avatar">{initials(name) || <FiHome size={20} />}</span>
        <h3>{name || "New vendor"}</h3>
        <span className="mf-vendor-pending">Pending approval</span>
      </div>

      <ul className="mf-vendor-contacts">
        {contacts.map(([Icon, value, placeholder]) => (
          <li key={placeholder} className={value.trim() ? undefined : "is-empty"}>
            <Icon size={14} />
            <span>{value.trim() || placeholder}</span>
          </li>
        ))}
      </ul>

      {supplies.length > 0 && (
        <div className="mf-vendor-chips">
          {supplies.map(({ name: key, label, icon: Icon }) => (
            <span key={key}>
              <Icon size={12} />
              {label}
            </span>
          ))}
        </div>
      )}

      <div className="mf-vendor-progress">
        <div className="mf-vendor-progress-label">
          <span>Required fields</span>
          <strong>{percent}%</strong>
        </div>
        <div
          className="mf-vendor-progress-track"
          role="progressbar"
          aria-label="Required fields completed"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        <ul>
          {Object.entries(SECTIONS).map(([key, section]) => {
            const complete = progress[key].done === progress[key].total;
            return (
              <li key={key} className={complete ? "is-done" : undefined}>
                <i aria-hidden="true">{complete && <FiCheck size={10} strokeWidth={3.5} />}</i>
                {section.title}
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}

export default function VendorRegistrationPage() {
  const toast = useToast();
  const { call: addVendor, loading } = useCreateVendor();

  const formik = useFormik({
    initialValues: EMPTY_VENDOR,
    validationSchema: vendorSchema,
    onSubmit: async (values, { resetForm }) => {
      // Optional fields are left out when blank.
      const optional = (value) => value.trim() || undefined;
      try {
        const created = await addVendor({
          name: values.name.trim(),
          contactPerson: values.contactPerson.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          address: values.address.trim(),
          city: values.city.trim(),
          state: optional(values.state),
          postalCode: optional(values.postalCode),
          country: values.country.trim(),
          taxId: optional(values.taxId),
          suppliesMedicine: values.suppliesMedicine,
          suppliesEquipment: values.suppliesEquipment,
          drugLicenseNo: values.suppliesMedicine ? values.drugLicenseNo.trim() : undefined,
          drugLicenseExpiry: values.suppliesMedicine ? values.drugLicenseExpiry : undefined,
        });
        resetForm();
        toast.success(`${created?.vendor_code ?? "The vendor"} was registered and is pending approval.`, {
          title: "Vendor registered",
        });
      } catch (err) {
        toast.error(err.message, { title: "Couldn't register vendor" });
      }
    },
  });

  const supplyError =
    (formik.touched.suppliesMedicine || formik.touched.suppliesEquipment || formik.submitCount > 0) &&
    formik.errors.suppliesMedicine;

  const progress = Object.fromEntries(
    Object.entries(SECTIONS).map(([key, section]) => [
      key,
      sectionProgress(section, formik.values, formik.errors),
    ]),
  );
  const done = Object.values(progress).reduce((sum, item) => sum + item.done, 0);
  const total = Object.values(progress).reduce((sum, item) => sum + item.total, 0);
  const remaining = total - done;

  const field = (name, label, Icon, props) => (
    <Field
      id={`vendor-${name}`}
      name={name}
      label={label}
      icon={<Icon size={17} />}
      formik={formik}
      {...props}
    />
  );

  return (
    <AdminShell title="Vendor Registration" breadcrumbs={getBreadcrumbs("tenders", "vendor-registration")}>
      <Loader show={loading} />
      <PageCard
        title="Register a vendor"
        description="New vendors stay pending until approved."
        footer={
          <div className="mf-vendor-footer">
            <span className="mf-vendor-footer-note">
              {remaining === 0
                ? "Ready to register"
                : `${remaining} required ${remaining === 1 ? "field" : "fields"} left`}
            </span>
            <button type="button" className="mf-page-card-btn" disabled={loading} onClick={() => formik.resetForm()}>
              Clear
            </button>
            <button type="submit" form={FORM_ID} className="mf-page-card-btn mf-page-card-btn--add" disabled={loading}>
              Register Vendor
            </button>
          </div>
        }
      >
        <div className="mf-vendor-layout">
          <form id={FORM_ID} className="mf-vendor-form" onSubmit={formik.handleSubmit} noValidate>
            <Section section={SECTIONS.details} progress={progress.details}>
              <div className="mf-vendor-grid">
                {field("name", "Vendor name", FiBriefcase, { required: true, maxLength: 255 })}
                {field("contactPerson", "Contact person", FiUser, { required: true, maxLength: 255 })}
                {field("email", "Email", FiMail, { required: true, type: "email", maxLength: 255 })}
                {field("phone", "Phone", FiPhone, { required: true, type: "tel", maxLength: 20 })}
              </div>
            </Section>

            <Section section={SECTIONS.address} progress={progress.address}>
              <div className="mf-vendor-grid">
                <div className="mf-vendor-wide">
                  {field("address", "Address", FiMapPin, { required: true, maxLength: 1000 })}
                </div>
                {field("city", "City", FiNavigation, { required: true, maxLength: 100 })}
                {field("state", "State", FiMap, { maxLength: 100 })}
                {field("postalCode", "Postal code", FiHash, { maxLength: 20 })}
                {field("country", "Country code", FiGlobe, {
                  required: true,
                  maxLength: 2,
                  hint: "2 letters, e.g. IN or US",
                })}
              </div>
            </Section>

            <Section section={SECTIONS.supplies} progress={progress.supplies}>
              <div className="mf-vendor-supplies">
                {SUPPLY_OPTIONS.map(({ name, label, hint, icon: Icon }) => (
                  <label key={name} className={`mf-vendor-supply${formik.values[name] ? " is-on" : ""}`}>
                    <input
                      type="checkbox"
                      name={name}
                      checked={formik.values[name]}
                      onChange={formik.handleChange}
                    />
                    <span className="mf-vendor-supply-icon">
                      <Icon size={20} />
                    </span>
                    <span className="mf-vendor-supply-text">
                      <strong>{label}</strong>
                      <small>{hint}</small>
                    </span>
                    <span className="mf-vendor-supply-check" aria-hidden="true">
                      <FiCheck size={12} strokeWidth={3.5} />
                    </span>
                  </label>
                ))}
              </div>
              {supplyError && (
                <p className="mf-upload-error mf-vendor-supply-error">
                  <FiAlertCircle size={13} />
                  {supplyError}
                </p>
              )}

              {formik.values.suppliesMedicine && (
                <div className="mf-vendor-license">
                  <h4>
                    <FiShield size={14} />
                    Drug license
                  </h4>
                  <div className="mf-vendor-grid">
                    {field("drugLicenseNo", "License number", FiShield, { required: true, maxLength: 100 })}
                    {field("drugLicenseExpiry", "Expiry date", FiCalendar, { required: true, type: "date" })}
                  </div>
                </div>
              )}

              <div className="mf-vendor-grid">
                {field("taxId", "Tax ID", FiFileText, { maxLength: 50, hint: "GSTIN, VAT number, EIN, …" })}
              </div>
            </Section>
          </form>

          <Summary values={formik.values} progress={progress} done={done} total={total} />
        </div>
      </PageCard>
    </AdminShell>
  );
}
