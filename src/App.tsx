import React from 'react';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErpProvider, useErp } from './context/ErpContext';
import { Layout } from './components/Layout';
import { KartonLogo } from './components/KartonLogo';
import { LoginView } from './views/LoginView';
import { DashboardView } from './views/DashboardView';
import { CustomersView } from './views/CustomersView';
import { OrdersView } from './views/OrdersView';
import { OrderDetailView } from './views/OrderDetailView';
import { PlanningView } from './views/PlanningView';
import { PaperWarehouseView } from './views/PaperWarehouseView';
import { SheetWarehouseView } from './views/SheetWarehouseView';
import { ProductionUnitView } from './views/ProductionUnitView';
import { PosterView } from './views/PosterView';
import { QualityDeliveryView } from './views/QualityDeliveryView';
import { DowntimeView, WasteView } from './views/WasteDowntimeView';
import { ShiftsLogbookView } from './views/ShiftsLogbookView';
import { ReportsView } from './views/ReportsView';
import { SettingsView, UsersView } from './views/UsersSettingsView';
import { canRoleAccessModule, ROLE_LABELS_FA } from './utils/erpLogic';

const AccessDeniedView: React.FC = () => {
  const { activeRole, setActiveSection } = useErp();
  return (
    <div className="max-w-lg mx-auto my-12 bg-white border border-red-200 rounded-2xl p-8 text-center space-y-4 shadow-xs">
      <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <h2 className="text-lg font-extrabold text-[#0D2854]">عدم دسترسی مجاز به این بخش</h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        حساب کاربری شما با سطح دسترسی <strong>«{ROLE_LABELS_FA[activeRole]}»</strong> مجوز مشاهده یا
        تغییر اطلاعات این ماژول را ندارد.
      </p>
      <button
        type="button"
        onClick={() => setActiveSection('dashboard')}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D2854] hover:bg-[#163E7A] text-white text-sm font-bold transition-colors"
      >
        <ArrowRight className="w-4 h-4" />
        بازگشت به داشبورد مجاز
      </button>
    </div>
  );
};

const ActiveModuleRouter: React.FC = () => {
  const { activeSection, activeRole } = useErp();

  if (!canRoleAccessModule(activeRole, activeSection)) {
    return <AccessDeniedView />;
  }

  switch (activeSection) {
    case 'dashboard':
      return <DashboardView />;
    case 'customers':
      return <CustomersView />;
    case 'orders':
      return <OrdersView />;
    case 'order-detail':
      return <OrderDetailView />;
    case 'planning':
      return <PlanningView />;
    case 'paper-warehouse':
      return <PaperWarehouseView />;
    case 'sheet-warehouse':
      return <SheetWarehouseView />;
    case 'corrugator':
      return <ProductionUnitView unit="corrugator" />;
    case 'cutting':
      return <ProductionUnitView unit="cutting" />;
    case 'flexo':
      return <ProductionUnitView unit="flexo" />;
    case 'poster':
      return <PosterView />;
    case 'diecut':
      return <ProductionUnitView unit="diecut" />;
    case 'gluing':
      return <ProductionUnitView unit="gluing" />;
    case 'packing':
      return <ProductionUnitView unit="packing" />;
    case 'qc':
      return <QualityDeliveryView />;
    case 'waste':
      return <WasteView />;
    case 'downtime':
      return <DowntimeView />;
    case 'shifts':
      return <ShiftsLogbookView />;
    case 'reports':
      return <ReportsView />;
    case 'users':
      return <UsersView />;
    case 'settings':
      return <SettingsView />;
    default:
      return <DashboardView />;
  }
};

const AppShell: React.FC = () => {
  const { authReady, isAuthenticated } = useErp();

  if (!authReady) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center bg-[#0D2854] text-white gap-4 p-6"
        dir="rtl"
      >
        <KartonLogo size="lg" variant="light" />
        <p className="text-xs text-blue-200 animate-pulse">
          در حال بررسی نشست امنیتی سامانه کارتن محمد دزفول...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginView />;
  }

  return (
    <Layout>
      <ActiveModuleRouter />
    </Layout>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <AppShell />
      </ErpProvider>
    </ErrorBoundary>
  );
}
