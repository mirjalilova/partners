// Standard template field keys -> their i18n label key. Lets us show built-in field
// labels in the current UI language instead of the value frozen when the template was made.
export const STD_FIELD_KEYS: Record<string, string> = {
  service_price: "owner.fieldServicePrice",
  prepayment: "owner.fieldPrepayment",
  deadline: "owner.fieldDeadline",
  penalty: "owner.fieldPenalty",
  sana: "owner.fieldSana",
  client_name: "owner.fieldClientName",
  client_passport: "owner.fieldClientPassport",
  client_birthdate: "owner.fieldClientBirthdate",
  client_phone: "owner.fieldClientPhone",
  client_address: "owner.fieldClientAddress",
};
