/** Lleva al primer campo inválido del formulario enviado y devuelve un mensaje con los que hay que revisar. */
export function invalidFields(e: Event): string {
  const bad = [...(e.target as HTMLFormElement).querySelectorAll<HTMLInputElement | HTMLSelectElement>('input.ng-invalid, select.ng-invalid')];
  bad[0]?.focus();
  return `Revisa: ${bad.map((el) => el.labels?.[0]?.textContent?.trim()).join(', ')}.`;
}
