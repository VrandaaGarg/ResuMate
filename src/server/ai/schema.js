// Checks a value against the JSON Schema subset used in prompts.js.
export function matchesSchema(value, schema) {
  switch (schema.type) {
    case "string":
      return typeof value === "string" && (!schema.enum || schema.enum.includes(value));
    case "integer":
      return Number.isInteger(value);
    case "array":
      return Array.isArray(value) && value.every((item) => matchesSchema(item, schema.items));
    case "object":
      return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        (schema.additionalProperties !== false || Object.keys(value).every((key) => Object.hasOwn(schema.properties, key))) &&
        schema.required.every((key) => Object.hasOwn(value, key) && matchesSchema(value[key], schema.properties[key]))
      );
    default:
      return false;
  }
}
