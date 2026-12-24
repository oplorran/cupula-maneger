/**
 * Barrel do design system.
 *
 * Importe sempre daqui (`@/components/ui`) e nunca do arquivo solto: assim a
 * troca de primitivo não obriga a caçar chamador, e a fronteira do DS fica
 * visível numa revisão de import.
 */
export { Alert } from "./alert";
export { ActionsMenu, type ItemMenu } from "./actions-menu";
export { Avatar, CelulaIdentidade } from "./avatar";
export { Badge } from "./badge";
export { BarraFiltros, CampoBusca, CampoData, CampoSelect, LimparFiltros, type OpcaoFiltro } from "./barra-filtros";
export { Breadcrumb, type Crumb } from "./breadcrumb";
export { Button, buttonVariants, type ButtonProps } from "./button";
export { ButtonLink } from "./button-link";
export {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  MetricCard,
  SectionCard,
} from "./card";
export { Checkbox } from "./checkbox";
export { Dialog } from "./dialog";
export { DonutGauge } from "./donut-gauge";
export { EmptyState } from "./empty-state";
export { FieldRow } from "./field-row";
export { FormField } from "./form-field";
export { Input } from "./input";
export { Label } from "./label";
export { GraficoReceita } from "./grafico-receita";
export { MiniBarChart } from "./mini-bar-chart";
export { PageHeader } from "./page-header";
export { Paginacao, usePaginacao } from "./paginacao";
export { Pagination } from "./pagination";
export { Progress } from "./progress";
export { RadioGroup, type RadioOpcao } from "./radio-group";
export { RankingList, type RankingItemProps } from "./ranking-list";
export { Select } from "./select";
export { Sheet } from "./sheet";
export { Skeleton, SkeletonGroup } from "./skeleton";
export { SerieSparkline } from "./sparkline";
export { StatusBadge, type EstadoSelo } from "./status-badge";
export { Switch } from "./switch";
export { TabPanel, Tabs, type AbaItem } from "./tabs";
export { Mono, Table, TableWrap, TBody, Td, TdVazio, Th, THead, Tr } from "./table";
export { Tooltip, TooltipProvider } from "./tooltip";
export { Textarea } from "./textarea";
