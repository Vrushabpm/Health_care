import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  MapPin, 
  Bell, 
  Heart,
  Menu,
  Phone,
  LogOut
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { NotificationCenter } from "@/components/NotificationCenter";
import { LanguageSelector } from "@/components/LanguageSelector";
interface MobileHeaderProps {
  showNotifications?: boolean;
}

const MobileHeader = ({ showNotifications = true }: MobileHeaderProps) => {
  const { user, signOut } = useAuth();
  const { toast } = useToast();

  const handleLogout = async () => {
    try {
      await signOut();
      toast({
        title: "Logged out successfully",
        description: "You have been signed out."
      });
    } catch (error) {
      toast({
        title: "Error logging out",
        description: "Please try again.",
        variant: "destructive"
      });
    }
  };

  const handlePhoneCall = () => {
    toast({
      title: "Calling Support",
      description: "Connecting to healthcare support...",
    });
    // In a real app, this would initiate a call
    setTimeout(() => {
      window.open('tel:+1-800-HEALTH', '_self');
    }, 1000);
  };

  const handleNotifications = () => {
    toast({
      title: "Notifications",
      description: "Opening notification center...",
    });
    // This could navigate to a notifications page or open a modal
  };

  return (
    <header className="sticky top-0 z-40 bg-gradient-to-r from-primary/90 to-secondary/90 backdrop-blur-sm border-b border-white/20">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">RuralCare</h1>
            <div className="flex items-center gap-1">
              <MapPin className="w-3 h-3 text-white/80" />
              <span className="text-xs text-white/80">Nabha</span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <LanguageSelector />
          <Button 
            size="sm" 
            variant="ghost" 
            className="text-white hover:bg-white/20 p-2"
            onClick={handlePhoneCall}
            title="Call Support"
          >
            <Phone className="w-4 h-4" />
          </Button>
          {showNotifications && (
            <div className="relative">
              <NotificationCenter />
            </div>
          )}
          <Button 
            size="sm" 
            variant="ghost" 
            className="text-white hover:bg-white/20 p-2"
            onClick={handleLogout}
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </header>
  );
};

export default MobileHeader;