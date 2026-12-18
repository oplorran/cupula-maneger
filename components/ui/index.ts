/**
 * Barrel do design system.
 *
 * Importe sempre daqui (`@/components/ui`) e nunca do arquivo solto: assim a
 * troca de primitivo não obriga a caçar chamador, e a fronteira do DS fica
 * visível numa revisão de import.
 */
export { Alert } from "./alert";
export { ActionsMenu, type ItemMenu } from "./actions-menu";
export { Badge } from "./badge";
export { Breadcrumb, type Crumb } from "./breadcrumb";
export { Button, buttonVariants, type ButtonProps } from "./button";
export { ButtonLink } from "./button-link";
export { Card, MetricCard, SectionCard } from "./card";
export { Checkbox } from "./checkbox";
export { Dialog } from "./dialog";
export { EmptyState } from "./empty-state";
export { FieldRow } from "./field-row";
export { FormField } from "./form-field";
export { Input } from "./input";
export { Label } from "./label";
export { PageHeader } from "./page-header";
export { Pagination } from "./pagination";
export { RadioGroup, type RadioOpcao } from "./radio-group";
export { Select } from "./select";
export { Sheet } from "./sheet";
export { Skeleton, SkeletonGroup } from "./skeleton";
export { StatusBadge, type EstadoSelo } from "./status-badge";
export { Switch } from "./switch";
export { TabPanel, Tabs, type AbaItem } from "./tabs";
export { Mono, Table, TableWrap, TBody, Td, TdVazio, Th, THead, Tr } from "./table";
export { Tooltip, TooltipProvider } from "./tooltip";
export { Textarea } from "./textarea";
