import type { ZodIssue } from "zod";
import { checkoutCustomerSchema, checkoutDeliverySchema } from "./store-order-policy";

export const checkoutSteps = ["Tus datos", "Entrega", "Revisar y confirmar"] as const;
export function checkoutFormValues(form: FormData) {
  return {
    customer: { name: form.get("name"), phone: form.get("phone"), email: form.get("email"), dni: form.get("dni") },
    delivery: { method: form.get("method"), shippingOriginId: form.get("shippingOriginId"), postalCode: form.get("postalCode"), address: form.get("address"), city: form.get("city"), province: form.get("province"),
      addressReview: form.get("addressReview"), addressParts: { streetName: form.get("streetName"), streetNumber: form.get("streetNumber"), floor: form.get("floor"), apartment: form.get("apartment"), provinceId: form.get("provinceId"), ...(form.get("localityId") ? { localityId: form.get("localityId") } : {}) },
    },
  };
}
export function checkoutStepIssues(step: 0 | 1, values: ReturnType<typeof checkoutFormValues>): ZodIssue[] {
  const group = step === 0 ? "customer" : "delivery";
  const result = step === 0 ? checkoutCustomerSchema.safeParse(values.customer) : checkoutDeliverySchema.safeParse(values.delivery);
  return result.success ? [] : result.error.issues.map((issue) => ({ ...issue, path: [group, ...issue.path] }));
}
export function checkoutIssueStep(issues: ZodIssue[]): 0 | 1 | 2 {
  return issues.some((issue) => issue.path[0] === "customer") ? 0 : issues.some((issue) => issue.path[0] === "delivery") ? 1 : 2;
}
export function checkoutFieldName(path: PropertyKey[]) {
  if (path[0] === "delivery" && path[1] === "addressParts") return String(path[2]);
  if (path[0] === "delivery" && path[1] === "addressReview") return "manualAddressConfirmation";
  if (path[0] === "delivery" && path[1] === "province") return "provinceId";
  if (path[0] === "delivery" && path[1] === "address") return "streetName";
  return path[0] === "customer" || path[0] === "delivery" ? String(path[1]) : String(path[0]);
}
