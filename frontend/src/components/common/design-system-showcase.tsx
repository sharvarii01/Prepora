"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCircle2, Info, Layers, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AppButton,
  ConfirmDialog,
  DashboardCard,
  EmptyState,
  LoadingState,
  PageContainer,
  PageHeader,
} from "@/components/shared";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const COLOR_SWATCHES = [
  { name: "Primary", token: "bg-primary", label: "Indigo Brand" },
  { name: "Accent", token: "bg-accent", label: "Growth Teal" },
  { name: "Secondary", token: "bg-secondary", label: "Slate Surface" },
  { name: "Success", token: "bg-success", label: "Healthy State" },
  { name: "Warning", token: "bg-warning", label: "Degraded State" },
  { name: "Destructive", token: "bg-destructive", label: "Error State" },
];

export function DesignSystemShowcase() {
  const [sliderValue, setSliderValue] = React.useState([60]);
  const [isLoadingDemo, setIsLoadingDemo] = React.useState(false);

  const triggerLoadingDemo = () => {
    setIsLoadingDemo(true);
    setTimeout(() => {
      setIsLoadingDemo(false);
      toast.success("Action completed", {
        description: "AppButton loading state verified with Sonner feedback.",
      });
    }, 900);
  };

  return (
    <PageContainer size="wide" className="space-y-8 py-10">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Foundation</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Design System</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <PageHeader
        eyebrow="UI Foundation"
        title="PREPORA Design System"
        description="Global CSS variable tokens, typography hierarchy, shadcn/ui primitives, and reusable shared components shared across all future modules."
        badge={<Badge variant="accent">shadcn/ui · Radix · Tailwind</Badge>}
      />

      <Tabs defaultValue="tokens" className="space-y-6">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="tokens">Tokens & Typography</TabsTrigger>
          <TabsTrigger value="actions">Buttons & Feedback</TabsTrigger>
          <TabsTrigger value="forms">Forms & Inputs</TabsTrigger>
          <TabsTrigger value="states">States & Patterns</TabsTrigger>
        </TabsList>

        <TabsContent value="tokens" className="space-y-6">
          <DashboardCard
            title="Color Palette"
            description="Semantic CSS variables defined in src/styles/globals.css supporting light and dark themes."
          >
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
              {COLOR_SWATCHES.map((swatch) => (
                <div key={swatch.name} className="space-y-2">
                  <div className={`h-16 w-full rounded-lg border border-border shadow-sm ${swatch.token}`} />
                  <div>
                    <p className="text-sm font-medium text-foreground">{swatch.name}</p>
                    <p className="text-xs text-muted-foreground">{swatch.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </DashboardCard>

          <DashboardCard
            title="Typography Scale"
            description="Plus Jakarta Sans for headings, Inter for interface copy, and JetBrains Mono for technical values."
          >
            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1 font-mono">font-display · 3xl</p>
                <p className="font-display text-3xl font-bold tracking-tight">
                  Prepare. Perform. Progress.
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1 font-mono">font-sans · base</p>
                <p className="text-base text-foreground leading-relaxed max-w-2xl">
                  Consistent hierarchy, generous whitespace, and accessible contrast guide every
                  workflow in PREPORA.
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1 font-mono">font-mono · sm</p>
                <p className="font-mono text-sm text-primary">GET /api/v1/health → 200 OK</p>
              </div>
            </div>
          </DashboardCard>

          <DashboardCard title="Badges & Avatars">
            <div className="flex flex-wrap items-center gap-3">
              <Badge>Default</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="outline">Outline</Badge>
              <Badge variant="accent">Accent</Badge>
              <Badge variant="success">Operational</Badge>
              <Badge variant="warning">Degraded</Badge>
              <Badge variant="destructive">Error</Badge>
              <Avatar>
                <AvatarFallback>ST</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarFallback>MN</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarFallback>AD</AvatarFallback>
              </Avatar>
            </div>
          </DashboardCard>
        </TabsContent>

        <TabsContent value="actions" className="space-y-6">
          <DashboardCard
            title="Button Variants & AppButton"
            description="Standard button variants plus loading-aware AppButton wrapper."
          >
            <div className="flex flex-wrap items-center gap-3">
              <Button>Primary</Button>
              <Button variant="accent">Accent</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button disabled>Disabled</Button>
              <AppButton
                loading={isLoadingDemo}
                loadingText="Running..."
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={triggerLoadingDemo}
              >
                Test Loading State
              </AppButton>
            </div>
          </DashboardCard>

          <DashboardCard
            title="Dialogs, Overlays & Notifications"
            description="Accessible replacements for browser alerts and confirmations using Dialog, AlertDialog, Popover, Tooltip, and Sonner."
          >
            <div className="flex flex-wrap items-center gap-3">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline">Open Dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Foundation Dialog</DialogTitle>
                    <DialogDescription>
                      Reusable accessible modal surface styled with PREPORA design tokens.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => toast.info("Dialog action noted")}>
                      Acknowledge
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <ConfirmDialog
                trigger={
                  <Button variant="destructive">
                    <Trash2 className="h-4 w-4" />
                    Confirm Action
                  </Button>
                }
                title="Confirm Foundation Action"
                description="This demonstrates the reusable ConfirmDialog component built on Radix AlertDialog."
                confirmLabel="Yes, Confirm"
                destructive
                onConfirm={() => toast.success("Confirmed via ConfirmDialog")}
              />

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="secondary">Open Popover</Button>
                </PopoverTrigger>
                <PopoverContent>
                  <p className="text-sm font-medium text-foreground">Contextual Popover</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Positioned cleanly using Radix Popper with keyboard dismissal.
                  </p>
                </PopoverContent>
              </Popover>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="icon" aria-label="Information tooltip">
                    <Info className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Tooltip powered by Radix UI</TooltipContent>
              </Tooltip>

              <Button
                variant="outline"
                onClick={() =>
                  toast("Notification dispatched", {
                    description: "Sonner toast system matches the active color theme.",
                  })
                }
              >
                <Bell className="h-4 w-4" />
                Trigger Toast
              </Button>
            </div>
          </DashboardCard>

          <div className="grid gap-4 md:grid-cols-3">
            <Alert variant="success">
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Success Alert</AlertTitle>
              <AlertDescription>Database and API dependencies are operational.</AlertDescription>
            </Alert>
            <Alert variant="warning">
              <Info className="h-4 w-4" />
              <AlertTitle>Warning Alert</AlertTitle>
              <AlertDescription>Optional environment variable is not yet set.</AlertDescription>
            </Alert>
            <Alert variant="destructive">
              <Info className="h-4 w-4" />
              <AlertTitle>Error Alert</AlertTitle>
              <AlertDescription>Unable to establish connection to upstream API.</AlertDescription>
            </Alert>
          </div>
        </TabsContent>

        <TabsContent value="forms" className="space-y-6">
          <DashboardCard
            title="Form Controls"
            description="Accessible shadcn/ui input primitives ready for future authentication and module forms."
          >
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="demo-text">Text Input</Label>
                  <Input id="demo-text" placeholder="Enter configuration label..." />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="demo-select">Select Control</Label>
                  <Select defaultValue="student">
                    <SelectTrigger id="demo-select">
                      <SelectValue placeholder="Choose role tier" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="student">Student</SelectItem>
                      <SelectItem value="mentor">Mentor</SelectItem>
                      <SelectItem value="administrator">Administrator</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="demo-textarea">Textarea</Label>
                  <Textarea id="demo-textarea" placeholder="Structured notes or feedback..." />
                </div>
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between rounded-lg border border-border p-4">
                  <div className="space-y-0.5">
                    <Label htmlFor="demo-switch">Switch Toggle</Label>
                    <p className="text-xs text-muted-foreground">Boolean preference control</p>
                  </div>
                  <Switch id="demo-switch" defaultChecked />
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox id="demo-check" defaultChecked />
                  <Label htmlFor="demo-check">Accessible checkbox selection</Label>
                </div>

                <RadioGroup defaultValue="option-a" className="flex gap-6">
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="option-a" id="opt-a" />
                    <Label htmlFor="opt-a">Option A</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="option-b" id="opt-b" />
                    <Label htmlFor="opt-b">Option B</Label>
                  </div>
                </RadioGroup>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <Label>Slider & Progress</Label>
                    <span className="font-mono text-xs text-muted-foreground">{sliderValue[0]}%</span>
                  </div>
                  <Slider
                    value={sliderValue}
                    onValueChange={setSliderValue}
                    max={100}
                    step={5}
                  />
                  <Progress value={sliderValue[0]} />
                </div>
              </div>
            </div>
          </DashboardCard>
        </TabsContent>

        <TabsContent value="states" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <DashboardCard title="Empty State Component">
              <EmptyState
                icon={<Layers className="h-5 w-5" />}
                title="No records configured"
                description="EmptyState provides consistent zero-data guidance without resorting to placeholder metrics."
              />
            </DashboardCard>
            <DashboardCard title="Loading Skeleton Component">
              <LoadingState variant="panel" />
            </DashboardCard>
          </div>

          <DashboardCard title="Accordion Component">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="item-1">
                <AccordionTrigger>Why is shadcn/ui mandated as the single UI library?</AccordionTrigger>
                <AccordionContent>
                  Standardizing on shadcn/ui ensures consistent styling, accessible Radix primitives,
                  global theme tokens, and zero competing component library CSS conflicts across all
                  six PREPORA modules.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-2">
                <AccordionTrigger>How is the PREPORA theme managed?</AccordionTrigger>
                <AccordionContent>
                  PREPORA uses a single unified light theme defined through HSL CSS custom
                  properties on the root element, ensuring consistent contrast across every
                  component, surface, chart, and toast.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </DashboardCard>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
