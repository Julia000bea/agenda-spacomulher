import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { CalendarCheck, CircleDollarSign, CalendarDays, TrendingUp } from "lucide-react";
import { PageTitle, Field } from "@/components/app/ui";
import { useStore } from "@/lib/store";
import { brl } from "@/lib/schedule";
import { clinicSummary } from "@/lib/clinic-summary";

const searchSchema = z.object({ year: z.coerce.number().int().min(1900).max(9999).optional().catch(undefined) });

export const Route = createFileRoute("/_authenticated/resumo")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Resumo da clínica — Spaço Mulher" },
      { name: "description", content: "Totais de atendimentos, valores dos serviços e médias mensais da Spaço Mulher." },
      { property: "og:title", content: "Resumo da clínica — Spaço Mulher" },
      { property: "og:description", content: "Acompanhamento anual e mensal dos atendimentos e valores dos serviços da clínica." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ClinicSummary,
});

function ClinicSummary() {
  const state = useStore();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const currentYear = new Date().getFullYear();
  const year = search.year ?? currentYear;
  const years = Array.from(new Set([currentYear, year, ...state.appointments.map((appointment) => Number(appointment.date.slice(0, 4)))])).sort((a, b) => b - a);
  const summary = clinicSummary(state.appointments, state.services, year);
  const number = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const metrics = [
    { label: "Total de atendimentos", value: number(summary.count), icon: CalendarCheck, tone: "bg-secondary text-secondary-foreground" },
    { label: "Valor total dos serviços", value: brl(summary.total), icon: CircleDollarSign, tone: "bg-accent text-accent-foreground" },
    { label: "Atendimentos por mês", value: number(summary.averageCount), icon: CalendarDays, tone: "bg-card text-card-foreground" },
    { label: "Valor médio por mês", value: brl(summary.averageValue), icon: TrendingUp, tone: "bg-card text-card-foreground" },
  ];

  return (
    <div>
      <PageTitle>Resumo da clínica</PageTitle>
      <div className="mb-5 flex items-end justify-between gap-4">
        <p className="text-sm text-muted-foreground">Agendados e concluídos · {year}</p>
        <div className="w-28 shrink-0">
          <Field label="Ano">
            <select className="field" value={year} onChange={(event) => void navigate({ search: { year: Number(event.target.value) } })}>
              {years.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        {metrics.map((metric) => (
          <div key={metric.label} className={`min-w-0 rounded-2xl border p-4 ${metric.tone}`}>
            <dt className="flex items-center gap-2 text-sm font-semibold">
              <metric.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {metric.label}
            </dt>
            <dd className="mt-3 break-words font-display text-2xl font-semibold tabular-nums sm:text-3xl">{metric.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">Cancelados não entram nos totais. Médias sobre os 12 meses do ano. Valores pelo preço atual dos serviços, não por pagamentos recebidos.</p>

      <section className="mt-8" aria-labelledby="monthly-title">
        <h2 id="monthly-title" className="mb-4 text-xl font-semibold">Mês a mês</h2>
        {summary.count === 0 && <p className="mb-4 text-sm text-muted-foreground">Nenhum atendimento agendado ou concluído em {year}.</p>}
        <table className="w-full text-sm tabular-nums">
          <caption className="sr-only">Atendimentos e valores mensais de {year}</caption>
          <thead className="border-b text-muted-foreground">
            <tr>
              <th scope="col" className="pb-3 text-left font-semibold">Mês</th>
              <th scope="col" className="pb-3 text-right font-semibold">Atendimentos</th>
              <th scope="col" className="pb-3 text-right font-semibold">Valor</th>
            </tr>
          </thead>
          <tbody>
            {summary.months.map((month, index) => (
              <tr key={month.month} className="border-b">
                <th scope="row" className="py-3 text-left font-medium capitalize">{new Date(year, index, 1).toLocaleDateString("pt-BR", { month: "long" })}</th>
                <td className="py-3 text-right">{month.count}</td>
                <td className="py-3 text-right">{brl(month.total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold text-primary">
              <th scope="row" className="py-4 text-left">Total</th>
              <td className="py-4 text-right">{summary.count}</td>
              <td className="py-4 text-right">{brl(summary.total)}</td>
            </tr>
          </tfoot>
        </table>
      </section>
    </div>
  );
}