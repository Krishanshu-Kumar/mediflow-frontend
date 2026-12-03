import { FaGavel } from "react-icons/fa";
import { FiBriefcase, FiCalendar,FiFileText, FiKey, FiLayers, FiList, FiPackage, FiSettings, FiShield, FiUserPlus, FiUsers } from "react-icons/fi";

// Each item: { key, label, icon, children?: [{ key, label, icon, color, href? }] }
export const NAV_SECTIONS = [
  {
    key: "management",
    label: "Management",
    icon: FiSettings,
    children: [
      { key: "tenants", label: "Tenants", icon: FiLayers, color: "#0d9488", href: "/admin/tenants" },
      { key: "master-codes", label: "Master Codes", icon: FiList, color: "#7c3aed", href: "/admin/master-codes" },
      { key: "roles", label: "Roles", icon: FiShield, color: "#e11d48", href: "/admin/roles" },
      { key: "permissions", label: "Permissions", icon: FiKey, color: "#d97706", href: "/admin/permissions" },
      { key: "financial-year", label: "Financial Year", icon: FiCalendar, color: "#0891b2", href: "/admin/financial-year" },
    ],
  },
  {
    key: "human-resource",
    label: "Human Resource",
    icon: FiUsers,
    children: [
      { key: "medical-staff", label: "Medical staff", icon: FiUserPlus, color: "#2563eb", href: "/admin/medical-staff" },
    ],
  },
  {
    key: "tenders",
    label: "Tenders",
    icon: FaGavel,
    children: [
      { key: "all-tenders", label: "All Tenders", icon: FiFileText, color: "#9333ea", href: "/admin/tenders" },
      { key: "tender-items", label: "Items", icon: FiPackage, color: "#ea580c", href: "/admin/tenders/items" },
      { key: "vendor-registration", label: "Vendor Registration", icon: FiBriefcase, color: "#2563eb", href: "/admin/tenders/vendor-registration" },
    ],
  },
];

// Finds the menu and sub menu whose `href` is the given path, so a freshly mounted
// sidebar can highlight the current page.
export const findNavByPath = (pathname) => {
  for (const section of NAV_SECTIONS) {
    const child = section.children?.find(({ href }) => href === pathname);
    if (child) return { section: section.key, child: child.key };
  }
  return null;
};

// Key of the menu that starts expanded, or null for none.
export const DEFAULT_SECTION = null;

// Builds "Admin / <menu> / <sub menu>" labels for the header breadcrumb.
export const getBreadcrumbs = (sectionKey, childKey) => {
  const section = NAV_SECTIONS.find(({ key }) => key === sectionKey);
  if (!section) return ["Admin"];
  const child = section.children?.find(({ key }) => key === childKey);
  return child ? ["Admin", section.label, child.label] : ["Admin", section.label];
};
