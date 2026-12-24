"use client";

import { usePathname, useRouter } from "next/navigation";

import { FormField, Select } from "@/components/ui";

export function SeletorMesCorrida({
  mes,
  meses,
}: {
  mes: string;
  meses: { chave: string; rotulo: string }[];
}) {
  const router = useRouter();
  const caminho = usePathname();

  return (
    <FormField label="Mês" htmlFor="corrida-mes" className="mb-4 w-full max-w-xs">
      <Select
        value={mes}
        onChange={(evento) => {
          router.push(`${caminho}?mes=${evento.target.value}`);
        }}
      >
        {meses.map((item) => (
          <option key={item.chave} value={item.chave}>
            {item.rotulo}
          </option>
        ))}
      </Select>
    </FormField>
  );
}
