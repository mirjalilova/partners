import {
  IconBuilding,
  IconChart,
  IconPlus,
  IconSignature,
  IconTag,
  IconUsers,
} from "@/components/icons";

export const ADMIN_NAV = [
  { key: "overview", tkey: "nav.overview", label: "Boshqaruv paneli", Icon: IconChart },
  { key: "businesses", tkey: "nav.partners", label: "Hamkorlar", Icon: IconBuilding },
  { key: "contracts", tkey: "nav.contracts", label: "Shartnomalar", Icon: IconUsers },
  { key: "tariffs", tkey: "nav.tariffs", label: "Tariflar", Icon: IconTag },
];

export const OWNER_NAV = [
  { key: "contracts", tkey: "nav.myContracts", label: "Shartnomalarim", Icon: IconUsers },
  { key: "create", tkey: "nav.newContract", label: "Yangi shartnoma", Icon: IconPlus },
  { key: "signature", tkey: "nav.signSeal", label: "Imzo va muhr", Icon: IconSignature },
  { key: "subscription", tkey: "nav.subscription", label: "Obuna", Icon: IconTag },
];
