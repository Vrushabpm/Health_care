import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Pill, Plus, Clock, CheckCircle, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface MedicineReminder {
  id: string;
  medicine_name: string;
  dosage: string;
  frequency: string;
  times: string[];
  start_date: string;
  end_date?: string;
  notes?: string;
  status: string; // Allow any string to match database
  next_reminder: string;
  created_at: string;
  updated_at: string;
  user_id: string;
}

interface MedicineLog {
  id: string;
  reminder_id: string;
  taken_at: string;
  status: string; // Allow any string to match database
  notes?: string;
  created_at: string;
  user_id: string;
}

export const MedicineReminder = () => {
  const [reminders, setReminders] = useState<MedicineReminder[]>([]);
  const [logs, setLogs] = useState<MedicineLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddingReminder, setIsAddingReminder] = useState(false);
  const [newReminder, setNewReminder] = useState({
    medicine_name: '',
    dosage: '',
    frequency: 'daily',
    times: ['08:00'],
    start_date: new Date().toISOString().split('T')[0],
    end_date: '',
    notes: ''
  });
  
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchReminders();
    fetchLogs();
    
    // Check for due reminders every minute
    const interval = setInterval(checkDueReminders, 60000);
    return () => clearInterval(interval);
  }, []);

  const fetchReminders = async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('medicine_reminders')
        .select('*')
        .eq('user_id', user.id)
        .order('next_reminder', { ascending: true });
      
      if (error) throw error;
      const normalized = (data ?? []) as MedicineReminder[];
      setReminders(normalized);
    } catch (error) {
      console.error('Error fetching reminders:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchLogs = async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('medicine_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('taken_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
        .order('taken_at', { ascending: false });
      
      if (error) throw error;
      const normalizedLogs = (data ?? []) as MedicineLog[];
      setLogs(normalizedLogs);
    } catch (error) {
      console.error('Error fetching logs:', error);
    }
  };

  const checkDueReminders = () => {
    const now = new Date();
    const dueReminders = reminders.filter(reminder => {
      if (reminder.status !== 'active') return false;
      const nextReminderTime = new Date(reminder.next_reminder);
      return nextReminderTime <= now;
    });

    dueReminders.forEach(reminder => {
      showNotification(reminder);
    });
  };

  const showNotification = (reminder: MedicineReminder) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`Medicine Reminder: ${reminder.medicine_name}`, {
        body: `Time to take your ${reminder.dosage}`,
        icon: '/favicon.ico',
      });
    }
    
    toast({
      title: "Medicine Reminder",
      description: `Time to take ${reminder.medicine_name} - ${reminder.dosage}`,
    });
  };

  const requestNotificationPermission = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        toast({
          title: "Notifications enabled",
          description: "You'll receive reminders for your medicines"
        });
      }
    }
  };

  const addReminder = async () => {
    if (!user || !newReminder.medicine_name || !newReminder.dosage) {
      toast({
        title: "Missing information",
        description: "Please fill in medicine name and dosage",
        variant: "destructive"
      });
      return;
    }

    try {
      // Calculate next reminder time
      const nextReminder = calculateNextReminder(newReminder.times[0], newReminder.frequency);
      
      const { error } = await supabase
        .from('medicine_reminders')
        .insert({
          user_id: user.id,
          medicine_name: newReminder.medicine_name,
          dosage: newReminder.dosage,
          frequency: newReminder.frequency,
          times: newReminder.times,
          start_date: newReminder.start_date,
          end_date: newReminder.end_date || null,
          notes: newReminder.notes || null,
          status: 'active',
          next_reminder: nextReminder.toISOString()
        });
      
      if (error) throw error;
      
      toast({
        title: "Reminder added",
        description: `Medicine reminder for ${newReminder.medicine_name} has been set`
      });
      
      setIsAddingReminder(false);
      setNewReminder({
        medicine_name: '',
        dosage: '',
        frequency: 'daily',
        times: ['08:00'],
        start_date: new Date().toISOString().split('T')[0],
        end_date: '',
        notes: ''
      });
      
      fetchReminders();
      requestNotificationPermission();
      
    } catch (error) {
      toast({
        title: "Error adding reminder",
        description: "Please try again",
        variant: "destructive"
      });
    }
  };

  const calculateNextReminder = (time: string, frequency: string): Date => {
    const now = new Date();
    const [hours, minutes] = time.split(':').map(Number);
    const next = new Date();
    next.setHours(hours, minutes, 0, 0);
    
    if (next <= now) {
      switch (frequency) {
        case 'daily':
          next.setDate(next.getDate() + 1);
          break;
        case 'weekly':
          next.setDate(next.getDate() + 7);
          break;
        case 'monthly':
          next.setMonth(next.getMonth() + 1);
          break;
      }
    }
    
    return next;
  };

  const markAsTaken = async (reminderId: string) => {
    if (!user) return;
    
    try {
      // Log the medicine intake
      await supabase
        .from('medicine_logs')
        .insert({
          user_id: user.id,
          reminder_id: reminderId,
          taken_at: new Date().toISOString(),
          status: 'taken'
        });
      
      // Update next reminder time
      const reminder = reminders.find(r => r.id === reminderId);
      if (reminder) {
        const nextReminder = calculateNextReminder(reminder.times[0], reminder.frequency);
        
        await supabase
           .from('medicine_reminders')
          .update({ next_reminder: nextReminder.toISOString() })
          .eq('id', reminderId);
      }
      
      toast({
        title: "Medicine taken",
        description: "Your medicine intake has been logged"
      });
      
      fetchReminders();
      fetchLogs();
      
    } catch (error) {
      toast({
        title: "Error logging medicine",
        description: "Please try again",
        variant: "destructive"
      });
    }
  };

  const toggleReminderStatus = async (reminderId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active';
    
    try {
      await supabase
        .from('medicine_reminders')
        .update({ status: newStatus })
        .eq('id', reminderId);
      
      toast({
        title: `Reminder ${newStatus}`,
        description: `Medicine reminder has been ${newStatus}`
      });
      
      fetchReminders();
    } catch (error) {
      toast({
        title: "Error updating reminder",
        description: "Please try again",
        variant: "destructive"
      });
    }
  };

  const deleteReminder = async (reminderId: string) => {
    try {
      await supabase
         .from('medicine_reminders')
        .delete()
        .eq('id', reminderId);
      
      toast({
        title: "Reminder deleted",
        description: "Medicine reminder has been removed"
      });
      
      fetchReminders();
    } catch (error) {
      toast({
        title: "Error deleting reminder",
        description: "Please try again",
        variant: "destructive"
      });
    }
  };

  const getDueStatus = (nextReminder: string) => {
    const now = new Date();
    const reminderTime = new Date(nextReminder);
    const diffMinutes = (reminderTime.getTime() - now.getTime()) / (1000 * 60);
    
    if (diffMinutes <= 0) return { status: 'overdue', color: 'destructive' as const };
    if (diffMinutes <= 30) return { status: 'due soon', color: 'secondary' as const };
    return { status: 'scheduled', color: 'outline' as const };
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p>Loading medicine reminders...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Pill className="w-5 h-5" />
                Medicine Reminders
              </CardTitle>
              <CardDescription>
                Set and track your medication schedule
              </CardDescription>
            </div>
            <Dialog open={isAddingReminder} onOpenChange={setIsAddingReminder}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Reminder
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Medicine Reminder</DialogTitle>
                  <DialogDescription>
                    Set up a new medication reminder
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="medicine_name">Medicine Name</Label>
                    <Input
                      id="medicine_name"
                      value={newReminder.medicine_name}
                      onChange={(e) => setNewReminder({...newReminder, medicine_name: e.target.value})}
                      placeholder="e.g., Paracetamol"
                    />
                  </div>
                  <div>
                    <Label htmlFor="dosage">Dosage</Label>
                    <Input
                      id="dosage"
                      value={newReminder.dosage}
                      onChange={(e) => setNewReminder({...newReminder, dosage: e.target.value})}
                      placeholder="e.g., 500mg, 1 tablet"
                    />
                  </div>
                  <div>
                    <Label htmlFor="frequency">Frequency</Label>
                    <Select 
                      value={newReminder.frequency} 
                      onValueChange={(value) => setNewReminder({...newReminder, frequency: value})}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="time">Reminder Time</Label>
                    <Input
                      id="time"
                      type="time"
                      value={newReminder.times[0]}
                      onChange={(e) => setNewReminder({...newReminder, times: [e.target.value]})}
                    />
                  </div>
                  <div>
                    <Label htmlFor="start_date">Start Date</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={newReminder.start_date}
                      onChange={(e) => setNewReminder({...newReminder, start_date: e.target.value})}
                    />
                  </div>
                  <div>
                    <Label htmlFor="notes">Notes (optional)</Label>
                    <Input
                      id="notes"
                      value={newReminder.notes}
                      onChange={(e) => setNewReminder({...newReminder, notes: e.target.value})}
                      placeholder="With food, before sleep, etc."
                    />
                  </div>
                  <Button onClick={addReminder} className="w-full">
                    Add Reminder
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
      </Card>

      {/* Active Reminders */}
      <Card>
        <CardHeader>
          <CardTitle>Active Reminders</CardTitle>
        </CardHeader>
        <CardContent>
          {reminders.filter(r => r.status === 'active').length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Pill className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No active medicine reminders</p>
              <p className="text-sm mt-2">Add a reminder to get started</p>
            </div>
          ) : (
            <div className="space-y-4">
              {reminders.filter(r => r.status === 'active').map((reminder) => {
                const dueStatus = getDueStatus(reminder.next_reminder);
                const nextTime = new Date(reminder.next_reminder).toLocaleString();
                
                return (
                  <div key={reminder.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{reminder.medicine_name}</h3>
                          <Badge variant={dueStatus.color}>
                            {dueStatus.status}
                          </Badge>
                          <Badge variant="outline">
                            {reminder.frequency}
                          </Badge>
                        </div>
                        
                        <p className="text-sm text-muted-foreground">
                          <strong>Dosage:</strong> {reminder.dosage}
                        </p>
                        
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Clock className="w-4 h-4" />
                          Next: {nextTime}
                        </div>
                        
                        {reminder.notes && (
                          <p className="text-sm text-muted-foreground">
                            <strong>Notes:</strong> {reminder.notes}
                          </p>
                        )}
                      </div>
                      
                      <div className="flex gap-2 ml-4">
                        <Button
                          size="sm"
                          onClick={() => markAsTaken(reminder.id)}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Taken
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleReminderStatus(reminder.id, reminder.status)}
                        >
                          Pause
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteReminder(reminder.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">No recent activity</p>
          ) : (
            <div className="space-y-3">
              {logs.slice(0, 10).map((log) => {
                const reminder = reminders.find(r => r.id === log.reminder_id);
                return (
                  <div key={log.id} className="flex items-center gap-3 text-sm">
                    <div className={`w-2 h-2 rounded-full ${
                      log.status === 'taken' ? 'bg-green-500' : 
                      log.status === 'missed' ? 'bg-red-500' : 'bg-yellow-500'
                    }`} />
                    <div className="flex-1">
                      <span className="font-medium">{reminder?.medicine_name}</span>
                      <span className="text-muted-foreground ml-2">
                        {log.status} on {new Date(log.taken_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};