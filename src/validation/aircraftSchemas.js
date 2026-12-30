import { z } from "zod";
import { HttpError } from "../errors/HttpError.js";

// Query values arrive as strings. Requiring at least one character stops
// an empty value (?minAltitude=) from silently becoming 0.
const text = z.string().trim().min(1).max(60);
const number = text.pipe(z.coerce.number());

// strictObject rejects unknown names, so a typo gives an error
// instead of quietly returning unfiltered results.
export const aircraftFiltersSchema = z
  .strictObject({
    search: text.optional(),
    country: text.optional(),
    onGround: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    minAltitude: number.optional(), // metres
    maxAltitude: number.optional(),
    minSpeed: number.optional(), // metres per second
    maxSpeed: number.optional(),
  })
  .refine((f) => !(f.minAltitude > f.maxAltitude), {
    path: ["minAltitude"],
    message: "minAltitude cannot be greater than maxAltitude",
  })
  .refine((f) => !(f.minSpeed > f.maxSpeed), {
    path: ["minSpeed"],
    message: "minSpeed cannot be greater than maxSpeed",
  });

export const icao24Schema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[0-9a-f]{6}$/, "ICAO24 must be 6 hexadecimal characters");

export function validate(schema, input) {
  const result = schema.safeParse(input);

  if (!result.success) {
    throw new HttpError(
      400,
      "Invalid request",
      result.error.issues.map((issue) => ({
        field: issue.path.join(".") || null,
        message: issue.message,
      }))
    );
  }

  return result.data;
}
