import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { Heart, Video, Pill, FileText, Users, MapPin, Clock, Stethoscope, Phone, Calendar, LogOut } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "@/components/LanguageSelector";

const Index = () => {
  const { user, signOut } = useAuth();
  const { t } = useTranslation();
  
  const features = [
    {
      icon: Video,
      title: t('features.videoConsultations.title'),
      description: t('features.videoConsultations.description'),
      color: "text-primary"
    },
    {
      icon: FileText,
      title: t('features.digitalRecords.title'),
      description: t('features.digitalRecords.description'),
      color: "text-secondary"
    },
    {
      icon: Pill,
      title: t('features.medicineTracker.title'),
      description: t('features.medicineTracker.description'),
      color: "text-accent"
    },
    {
      icon: Stethoscope,
      title: t('features.aiSymptomChecker.title'),
      description: t('features.aiSymptomChecker.description'),
      color: "text-primary"
    }
  ];

  const stats = [
    { label: t('stats.villagesServed'), value: "173", icon: MapPin },
    { label: t('stats.doctorsAvailable'), value: "11/23", icon: Users },
    { label: t('stats.responseTime'), value: "<2min", icon: Clock }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
              <Heart className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              RuralCare
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-6">
            <a href="#features" className="text-muted-foreground hover:text-foreground transition-colors">{t('navigation.features')}</a>
            <a href="#about" className="text-muted-foreground hover:text-foreground transition-colors">{t('navigation.about')}</a>
            <a href="#contact" className="text-muted-foreground hover:text-foreground transition-colors">{t('navigation.contact')}</a>
          </nav>
          <div className="flex items-center gap-3">
            <LanguageSelector />
            <Button variant="outline" className="hidden sm:flex">
              <Phone className="w-4 h-4 mr-2" />
              {t('common.emergency')}
            </Button>
            <span className="text-sm text-muted-foreground hidden lg:block">{t('common.welcome')}, {user?.email}</span>
            <Button variant="outline" onClick={signOut} size="sm">
              <LogOut className="w-4 h-4 mr-2" />
              {t('common.signOut')}
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto text-center max-w-4xl">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
            <Heart className="w-4 h-4" />
            {t('hero.tagline')}
          </div>
          
          <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            {t('hero.title')}
          </h1>
          
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto leading-relaxed">
            {t('hero.description')}
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Button size="lg" className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 text-lg px-8 py-6" asChild>
              <a href="/dashboard">
                <Video className="w-5 h-5 mr-2" />
                {t('hero.patientDashboard')}
              </a>
            </Button>
            <Button size="lg" variant="outline" className="text-lg px-8 py-6" asChild>
              <a href="/doctor-dashboard">
                <Stethoscope className="w-5 h-5 mr-2" />
                {t('hero.doctorDashboard')}
              </a>
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-2xl mx-auto">
            {stats.map((stat, index) => (
              <Card key={index} className="border-0 bg-card/50 backdrop-blur-sm shadow-soft">
                <CardContent className="p-6 text-center">
                  <stat.icon className="w-8 h-8 text-primary mx-auto mb-2" />
                  <div className="text-2xl font-bold text-foreground">{stat.value}</div>
                  <div className="text-sm text-muted-foreground">{stat.label}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-4 bg-muted/30">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <Badge variant="outline" className="mb-4">{t('features.keyFeatures')}</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              {t('features.completeHealthcare')}
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              {t('features.ruralOptimized')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {features.map((feature, index) => (
              <Card key={index} className="group hover:shadow-medical transition-all duration-300 border-0 bg-card/80 backdrop-blur-sm">
                <CardHeader className="pb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <feature.icon className={`w-6 h-6 ${feature.color}`} />
                    </div>
                    <CardTitle className="text-xl">{feature.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Problem Statement */}
      <section id="about" className="py-20 px-4">
        <div className="container mx-auto max-w-4xl">
          <div className="text-center mb-12">
            <Badge variant="outline" className="mb-4">The Challenge</Badge>
            <h2 className="text-3xl md:text-4xl font-bold mb-6">
              Addressing Rural Healthcare Crisis
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <Card className="border-l-4 border-l-destructive bg-destructive/5">
                <CardHeader>
                  <CardTitle className="text-destructive">Current Situation</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-destructive" />
                    <span>Only 11 doctors for 23 sanctioned posts</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <MapPin className="w-5 h-5 text-destructive" />
                    <span>173 villages without adequate healthcare</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-destructive" />
                    <span>Long travel times for basic medical care</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div>
              <Card className="border-l-4 border-l-secondary bg-secondary/5">
                <CardHeader>
                  <CardTitle className="text-secondary">Our Solution</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Video className="w-5 h-5 text-secondary" />
                    <span>Instant telemedicine consultations</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-secondary" />
                    <span>Offline-capable digital health records</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Pill className="w-5 h-5 text-secondary" />
                    <span>Real-time medicine availability tracking</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-gradient-to-r from-primary via-secondary to-accent">
        <div className="container mx-auto text-center max-w-3xl">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            Ready to Transform Rural Healthcare?
          </h2>
          <p className="text-xl text-white/90 mb-8">
            Join thousands of patients and healthcare providers already using RuralCare
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" variant="secondary" className="text-lg px-8 py-6">
              Download App
            </Button>
            <Button size="lg" variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20 text-lg px-8 py-6">
              Learn More
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 bg-card border-t border-border/50">
        <div className="container mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center gap-2 mb-4 md:mb-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                <Heart className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold">RuralCare</span>
            </div>
            <div className="text-center md:text-right">
              <p className="text-muted-foreground mb-2">
                Smart India Hackathon 2024 Project
              </p>
              <p className="text-sm text-muted-foreground">
                Bringing healthcare to rural Nabha and beyond
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;