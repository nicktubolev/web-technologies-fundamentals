import { z } from "zod";

export const CONTRACT_TYPES = ["Постачання", "Купівлі-продажу", "Оренди", "Підряду", "Надання послуг", "Ліцензійний"] as const;

const isoDate = z.iso.date({ error: "Дата у форматі РРРР-ММ-ДД" });

export const contractInputSchema = z
  .object({
    clientCompany: z.string().trim().min(2, "Назва фірми: щонайменше 2 символи").max(120),
    contractType: z.enum(CONTRACT_TYPES, { error: `Вид договору: одне з ${CONTRACT_TYPES.join(", ")}` }),
    startDate: isoDate,
    endDate: isoDate,
  })
  .refine((c) => c.endDate >= c.startDate, { message: "Дата закінчення не раніше дати початку", path: ["endDate"] });

export type ContractInput = z.infer<typeof contractInputSchema>;

export type Contract = ContractInput & {
  id: number;
  createdAt: string;
  updatedAt: string;
};

export function isActive(contract: Contract, today = new Date().toISOString().slice(0, 10)): boolean {
  return contract.startDate <= today && today <= contract.endDate;
}
