import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Heart, User, UserCheck, Phone, Mail } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function Auth() {
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    fullName: "",
    role: "patient",
    phone: "",
    village: "",
    otp: ""
  });

  useEffect(() => {
    // Check if user is already logged in and redirect based on role
    const checkUser = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && userRole) {
          if (userRole === 'doctor') {
            navigate("/doctor-dashboard");
          } else {
            navigate("/dashboard");
          }
        }
      } catch (error) {
        console.error('Error checking user session:', error);
      }
    };
    checkUser();
  }, [navigate, userRole]);

  // Normalize to E.164 format; default to +91 for typical Indian inputs
  const normalizePhone = (value: string) => {
    let v = (value || '').trim();
    // Remove spaces, hyphens, parentheses
    v = v.replace(/[()\s-]/g, '');

    // Reject anything non-numeric/+ early
    if (!/^\+?\d+$/.test(v)) return null;

    // Drop leading 0 for 11-digit formats like 0XXXXXXXXXX
    if (/^0\d{10}$/.test(v)) v = v.slice(1);

    // Auto-prepend +91 for 10-digit Indian numbers
    if (/^\d{10}$/.test(v)) v = `+91${v}`;

    // Ensure leading +
    if (!v.startsWith('+')) v = `+${v}`;

    // Final E.164 check
    if (!/^\+\d{8,15}$/.test(v)) return null;

    return v;
  };

  const sendOtp = async (rawPhone: string) => {
    const phone = normalizePhone(rawPhone);
    if (!phone) {
      toast({
        title: "Invalid phone number",
        description: "Enter number in international format, e.g., +919876543210",
        variant: "destructive"
      });
      return { error: new Error('invalid_phone_format') } as const;
    }
    return await supabase.auth.signInWithOtp({ phone });
  };

  const verifyOtpCode = async (rawPhone: string, token: string) => {
    const phone = normalizePhone(rawPhone);
    if (!phone) {
      toast({
        title: "Invalid phone number",
        description: "Enter number in international format, e.g., +919876543210",
        variant: "destructive"
      });
      return { error: new Error('invalid_phone_format') } as const;
    }
    return await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (authMethod === 'email') {
        const { error } = await supabase.auth.signUp({
          email: formData.email,
          password: formData.password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: {
              full_name: formData.fullName,
              role: formData.role,
              phone: formData.phone,
              village: formData.village
            }
          }
        });

        if (error) {
          if (error.message.includes("already registered")) {
            toast({
              title: "Account exists",
              description: "This email is already registered. Please sign in instead.",
              variant: "destructive"
            });
          } else {
            toast({
              title: "Sign up failed",
              description: error.message,
              variant: "destructive"
            });
          }
        } else {
          toast({
            title: "Account created!",
            description: "Please check your email to verify your account.",
          });
        }
      } else {
        // Phone signup
        if (!isOtpSent) {
          const { error } = await sendOtp(formData.phone);

          if (error) {
            const msg = (error as any)?.message || String(error);
            if (msg.includes("phone_provider_disabled") || msg.includes("Unsupported phone provider")) {
              toast({
                title: "Phone authentication not available",
                description: "Phone authentication is not configured. Please use email registration instead.",
                variant: "destructive"
              });
            } else if (msg.includes('sms_send_failed') || msg.includes('21211')) {
              toast({
                title: "Invalid phone number",
                description: "Use a valid number in E.164 format, e.g., +919876543210",
                variant: "destructive"
              });
            } else {
              toast({
                title: "Failed to send OTP",
                description: msg,
                variant: "destructive"
              });
            }
          } else {
            setIsOtpSent(true);
            toast({
              title: "OTP sent!",
              description: "Please check your phone for the verification code.",
            });
          }
        } else {
          const { error } = await verifyOtpCode(formData.phone, formData.otp);

          if (error) {
            toast({
              title: "Verification failed",
              description: (error as any)?.message || 'Invalid code',
              variant: "destructive"
            });
          } else {
            toast({
              title: "Phone verified!",
              description: "Your account has been created successfully.",
            });
          }
        }
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (authMethod === 'email') {
        const { error } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        });

        if (error) {
          if (error.message.includes("Invalid login credentials")) {
            toast({
              title: "Invalid credentials",
              description: "Please check your email and password.",
              variant: "destructive"
            });
          } else {
            toast({
              title: "Sign in failed",
              description: error.message,
              variant: "destructive"
            });
          }
        } else {
          toast({
            title: "Welcome back!",
            description: "You have been signed in successfully.",
          });
          // Wait a moment for auth state to update, then navigate
          setTimeout(() => {
            // Get user role and navigate accordingly
            const checkRoleAndNavigate = async () => {
              try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                  const { data: profile } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('user_id', user.id)
                    .maybeSingle();
                  
                  if (profile?.role === 'doctor') {
                    navigate("/doctor-dashboard");
                  } else {
                    navigate("/dashboard");
                  }
                }
              } catch (error) {
                console.error('Error checking role:', error);
                navigate("/dashboard"); // fallback
              }
            };
            checkRoleAndNavigate();
          }, 1000);
        }
      } else {
        // Phone signin
        if (!isOtpSent) {
          const { error } = await sendOtp(formData.phone);

          if (error) {
            if (error.message.includes("phone_provider_disabled") || error.message.includes("Unsupported phone provider")) {
              toast({
                title: "Phone authentication not available",
                description: "Phone authentication is not configured. Please use email sign-in instead.",
                variant: "destructive"
              });
            } else {
              toast({
                title: "Failed to send OTP",
                description: error.message,
                variant: "destructive"
              });
            }
          } else {
            setIsOtpSent(true);
            toast({
              title: "OTP sent!",
              description: "Please check your phone for the verification code.",
            });
          }
        } else {
          const { error } = await supabase.auth.verifyOtp({
            phone: formData.phone,
            token: formData.otp,
            type: 'sms'
          });

          if (error) {
            toast({
              title: "Verification failed",
              description: error.message,
              variant: "destructive"
            });
          } else {
            toast({
              title: "Welcome back!",
              description: "You have been signed in successfully.",
            });
            // Wait a moment for auth state to update, then navigate
            setTimeout(() => {
              // Get user role and navigate accordingly
              const checkRoleAndNavigate = async () => {
                try {
                  const { data: { user } } = await supabase.auth.getUser();
                  if (user) {
                    const { data: profile } = await supabase
                      .from('profiles')
                      .select('role')
                      .eq('user_id', user.id)
                      .maybeSingle();
                    
                    if (profile?.role === 'doctor') {
                      navigate("/doctor-dashboard");
                    } else {
                      navigate("/dashboard");
                    }
                  }
                } catch (error) {
                  console.error('Error checking role:', error);
                  navigate("/dashboard"); // fallback
                }
              };
              checkRoleAndNavigate();
            }, 1000);
          }
        }
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-12 h-12 bg-primary rounded-full flex items-center justify-center">
            <Heart className="w-6 h-6 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl">RuralCare</CardTitle>
          <CardDescription>
            Healthcare for everyone, everywhere
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="signin" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign In</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>
            
            <TabsContent value="signin">
              <div className="space-y-4">
                {/* Authentication method selector */}
                <div className="flex gap-2 p-1 bg-muted rounded-lg">
                  <Button
                    type="button"
                    variant={authMethod === 'email' ? 'default' : 'ghost'}
                    className="flex-1 h-8 text-xs"
                    onClick={() => {
                      setAuthMethod('email');
                      setIsOtpSent(false);
                    }}
                  >
                    <Mail className="w-3 h-3 mr-1" />
                    Email
                  </Button>
                  <Button
                    type="button"
                    variant={authMethod === 'phone' ? 'default' : 'ghost'}
                    className="flex-1 h-8 text-xs"
                    onClick={() => {
                      setAuthMethod('phone');
                      setIsOtpSent(false);
                    }}
                  >
                    <Phone className="w-3 h-3 mr-1" />
                    Phone
                  </Button>
                </div>

                <form onSubmit={handleSignIn} className="space-y-4">
                  {authMethod === 'email' ? (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="signin-email">Email</Label>
                        <Input
                          id="signin-email"
                          type="email"
                          value={formData.email}
                          onChange={(e) => handleInputChange("email", e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="signin-password">Password</Label>
                        <Input
                          id="signin-password"
                          type="password"
                          value={formData.password}
                          onChange={(e) => handleInputChange("password", e.target.value)}
                          required
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="signin-phone">Phone Number</Label>
                        <Input
                          id="signin-phone"
                          type="tel"
                          placeholder="+1234567890"
                          value={formData.phone}
                          onChange={(e) => handleInputChange("phone", e.target.value)}
                          required
                        />
                      </div>
                      {isOtpSent && (
                        <div className="space-y-2">
                          <Label htmlFor="signin-otp">Verification Code</Label>
                          <Input
                            id="signin-otp"
                            type="text"
                            placeholder="123456"
                            value={formData.otp}
                            onChange={(e) => handleInputChange("otp", e.target.value)}
                            required
                          />
                        </div>
                      )}
                    </>
                  )}
                  
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading 
                      ? "Loading..." 
                      : authMethod === 'phone' && !isOtpSent 
                        ? "Send Code" 
                        : authMethod === 'phone' && isOtpSent 
                          ? "Verify Code"
                          : "Sign In"
                    }
                  </Button>
                </form>
              </div>
            </TabsContent>
            
            <TabsContent value="signup">
              <div className="space-y-4">
                {/* Authentication method selector */}
                <div className="flex gap-2 p-1 bg-muted rounded-lg">
                  <Button
                    type="button"
                    variant={authMethod === 'email' ? 'default' : 'ghost'}
                    className="flex-1 h-8 text-xs"
                    onClick={() => {
                      setAuthMethod('email');
                      setIsOtpSent(false);
                    }}
                  >
                    <Mail className="w-3 h-3 mr-1" />
                    Email
                  </Button>
                  <Button
                    type="button"
                    variant={authMethod === 'phone' ? 'default' : 'ghost'}
                    className="flex-1 h-8 text-xs"
                    onClick={() => {
                      setAuthMethod('phone');
                      setIsOtpSent(false);
                    }}
                  >
                    <Phone className="w-3 h-3 mr-1" />
                    Phone
                  </Button>
                </div>

                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="fullname">Full Name</Label>
                    <Input
                      id="fullname"
                      value={formData.fullName}
                      onChange={(e) => handleInputChange("fullName", e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="role">I am a</Label>
                    <Select value={formData.role} onValueChange={(value) => handleInputChange("role", value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="patient">
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4" />
                            Patient
                          </div>
                        </SelectItem>
                        <SelectItem value="doctor">
                          <div className="flex items-center gap-2">
                            <UserCheck className="w-4 h-4" />
                            Doctor
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {authMethod === 'email' ? (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          value={formData.email}
                          onChange={(e) => handleInputChange("email", e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="password">Password</Label>
                        <Input
                          id="password"
                          type="password"
                          value={formData.password}
                          onChange={(e) => handleInputChange("password", e.target.value)}
                          required
                          minLength={6}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone Number (Optional)</Label>
                        <Input
                          id="phone"
                          type="tel"
                          placeholder="+1234567890"
                          value={formData.phone}
                          onChange={(e) => handleInputChange("phone", e.target.value)}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone Number</Label>
                        <Input
                          id="phone"
                          type="tel"
                          placeholder="+1234567890"
                          value={formData.phone}
                          onChange={(e) => handleInputChange("phone", e.target.value)}
                          required
                        />
                      </div>
                      {isOtpSent && (
                        <div className="space-y-2">
                          <Label htmlFor="otp">Verification Code</Label>
                          <Input
                            id="otp"
                            type="text"
                            placeholder="123456"
                            value={formData.otp}
                            onChange={(e) => handleInputChange("otp", e.target.value)}
                            required
                          />
                        </div>
                      )}
                    </>
                  )}
                  
                  <div className="space-y-2">
                    <Label htmlFor="village">Village/City</Label>
                    <Input
                      id="village"
                      value={formData.village}
                      onChange={(e) => handleInputChange("village", e.target.value)}
                    />
                  </div>
                  
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading 
                      ? "Loading..." 
                      : authMethod === 'phone' && !isOtpSent 
                        ? "Send Code" 
                        : authMethod === 'phone' && isOtpSent 
                          ? "Verify & Create Account"
                          : "Create Account"
                    }
                  </Button>
                </form>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}