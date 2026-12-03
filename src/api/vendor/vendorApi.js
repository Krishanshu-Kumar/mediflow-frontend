import api from "../global/apiHelper";
import useApi from "../global/useApi";

// All /vendors routes require a Super Admin token (attached by the apiHelper interceptor).
// Vendors are global: they don't belong to a tenant.

/**
 * POST /vendors/ — the vendor starts as pending until approved. Needs at least one of
 * suppliesMedicine / suppliesEquipment; medicine also needs the drug license number and expiry
 * (YYYY-MM-DD). 409 if the email, or the tax ID within the country, is already registered.
 */
export const createVendor = ({
  name,
  contactPerson,
  email,
  phone,
  address,
  city,
  state,
  postalCode,
  country,
  taxId,
  drugLicenseNo,
  drugLicenseExpiry,
  suppliesMedicine,
  suppliesEquipment,
}) =>
  api.post("/vendors/", {
    name,
    contact_person: contactPerson,
    email,
    phone,
    address,
    city,
    state,
    postal_code: postalCode,
    country,
    tax_id: taxId,
    drug_license_no: drugLicenseNo,
    drug_license_expiry: drugLicenseExpiry,
    supplies_medicine: suppliesMedicine,
    supplies_equipment: suppliesEquipment,
  });

export const useCreateVendor = () => useApi(createVendor);
