import {
  IconBuilding,
  IconChart,
  IconFile,
  IconPlus,
  IconSignature,
  IconTag,
  IconUsers,
} from "@/components/icons";

export const ADMIN_NAV = [
  { key: "overview", label: "Boshqaruv paneli", Icon: IconChart },
  { key: "businesses", label: "Bizneslar", Icon: IconBuilding },
  { key: "categories", label: "Kategoriyalar", Icon: IconTag },
  { key: "templates", label: "Shablonlar", Icon: IconFile },
  { key: "contracts", label: "Shartnomalar", Icon: IconUsers },
];

export const OWNER_NAV = [
  { key: "contracts", label: "Shartnomalarim", Icon: IconUsers },
  { key: "create", label: "Yangi shartnoma", Icon: IconPlus },
  { key: "signature", label: "Imzo va muhr", Icon: IconSignature },
];
