import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Stethoscope, 
  Calendar, 
  Pill, 
  FileText, 
  Video, 
  Phone,
  Home,
  Bell
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileNavigationProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const MobileNavigation = ({ activeTab, setActiveTab }: MobileNavigationProps) => {
  const navItems = [
    { id: "overview", icon: Home, label: "Home" },
    { id: "symptoms", icon: Stethoscope, label: "Checkup" },
    { id: "appointments", icon: Calendar, label: "Appointments" },
    { id: "medicines", icon: Pill, label: "Medicine" },
    { id: "video", icon: Video, label: "Video Call" }
  ];

  return (
    <Card className="fixed bottom-0 left-0 right-0 z-50 rounded-t-xl border-t bg-card/95 backdrop-blur-sm shadow-lg">
      <div className="flex items-center justify-around px-2 py-3">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-all duration-200",
              activeTab === item.id
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className={cn(
              "w-5 h-5 transition-transform",
              activeTab === item.id && "scale-110"
            )} />
            <span className="text-xs font-medium">{item.label}</span>
          </button>
        ))}
      </div>
    </Card>
  );
};

export default MobileNavigation;