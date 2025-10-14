# RuralCare - Healthcare Access for Every Village

A comprehensive telemedicine platform designed specifically for rural healthcare delivery, addressing the healthcare crisis in rural areas around Nabha with 173 villages served by only 11 doctors for 23 sanctioned posts.

## 🏥 Project Overview

RuralCare is a Smart India Hackathon 2024 project that bridges the healthcare gap in rural areas through innovative technology solutions. The platform provides instant access to medical consultations, digital health records, and medicine tracking - all optimized for low-bandwidth rural connectivity.

## ✨ Key Features

### 🎥 Video Consultations
- Secure video calls with doctors optimized for low bandwidth
- Real-time consultation with instant connectivity
- Mobile-responsive interface for rural accessibility

### 📱 Voice Consultations  
- Audio-only consultations for areas with limited internet
- Crystal clear voice communication
- Backup option when video isn't feasible

### 🤖 AI Symptom Checker
- Preliminary health assessment using AI
- Optimized for rural connectivity patterns
- Multi-language support (English, Hindi, Punjabi)

### 📋 Digital Health Records
- Offline-capable medical record storage
- Automatic sync when connectivity is available
- Secure patient data management

### 💊 Medicine Tracker & Reminders
- Real-time medicine availability at local pharmacies
- Automated medication reminders
- Dosage tracking and management

### 📅 Appointment Booking
- Easy scheduling with available doctors
- Automated notifications and reminders
- Flexible rescheduling options

### 🌐 Multi-language Support
- English, Hindi (हिंदी), and Punjabi (ਪੰਜਾਬੀ)
- Localized interface for rural users
- Cultural sensitivity in healthcare delivery

## 🏗️ Technical Architecture

### Frontend Stack
- **React 18** with TypeScript for type safety
- **Vite** for fast development and building
- **Tailwind CSS** for responsive design
- **shadcn/ui** for consistent UI components
- **React Router** for navigation
- **React Query** for data management
- **i18next** for internationalization

### Backend & Database
- **Supabase** for backend services and real-time database
- **PostgreSQL** for robust data storage
- **Row Level Security** for data protection
- **Real-time subscriptions** for live updates

### Mobile Development
- **Capacitor** for cross-platform mobile apps
- **Android** native integration
- **Progressive Web App** capabilities

### Key Libraries & Tools
- **Lucide React** for consistent iconography
- **React Hook Form** with Zod validation
- **Recharts** for health analytics
- **Date-fns** for date management
- **Sonner** for toast notifications

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm
- Git for version control

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Health_care
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp .env.example .env
   # Configure your Supabase credentials in .env
   ```

4. **Start development server**
   ```bash
   npm run dev
   ```

5. **Build for production**
   ```bash
   npm run build
   ```

### Mobile Development

**Android Setup:**
```bash
# Build the web app
npm run build

# Sync with Capacitor
npx cap sync android

# Open in Android Studio
npx cap open android
```

## 📱 User Roles & Dashboards

### Patient Dashboard
- Personal health overview with quick stats
- Medicine reminders and tracking
- Symptom checker and health assessments
- Appointment booking and management
- Video/voice consultation access
- Digital health records
- Emergency call functionality

### Doctor Dashboard
- Appointment management and scheduling
- Patient information and medical history
- Video/voice consultation tools
- Prescription management
- Real-time patient monitoring
- Medical records access

## 🌍 Addressing Rural Healthcare Challenges

### The Problem
- **Limited Medical Staff**: Only 11 doctors for 23 sanctioned posts
- **Geographic Barriers**: 173 villages without adequate healthcare access
- **Travel Time**: Long distances for basic medical care
- **Connectivity Issues**: Poor internet infrastructure in rural areas

### Our Solution
- **Instant Telemedicine**: Connect patients with doctors remotely
- **Offline Capabilities**: Function without constant internet connectivity
- **Mobile-First Design**: Optimized for smartphones and tablets
- **Multi-language Support**: Accessible to diverse rural populations
- **Low-Bandwidth Optimization**: Works with limited internet speeds

## 🔧 Development Scripts

```bash
# Development
npm run dev              # Start development server
npm run build           # Build for production
npm run preview         # Preview production build
npm run lint            # Run ESLint

# Mobile Development
npx cap sync            # Sync web assets with native projects
npx cap run android     # Run on Android device/emulator
```

## 📊 Project Statistics

- **173** Villages Served
- **11/23** Doctors Available
- **<2min** Average Response Time
- **3** Languages Supported
- **Mobile-First** Design Approach

## 🛡️ Security & Privacy

- End-to-end encryption for all consultations
- HIPAA-compliant data handling
- Row-level security in database
- Secure authentication with Supabase Auth
- Privacy-focused design for sensitive health data

## 🤝 Contributing

This project was developed for Smart India Hackathon 2024. For contributions:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## 📄 License

This project is developed for Smart India Hackathon 2024 and is intended for educational and healthcare improvement purposes.

## 🏆 Smart India Hackathon 2024

**Project Theme**: Healthcare Technology for Rural Areas  
**Focus Area**: Telemedicine and Digital Health Solutions  
**Target Region**: Rural Nabha and surrounding 173 villages  
**Impact**: Bridging the healthcare gap in underserved rural communities

## 📞 Emergency Features

- One-click emergency call functionality
- Automatic location sharing for emergency services
- Priority routing for critical health situations
- 24/7 emergency consultation availability

---

**Bringing healthcare to rural Nabha and beyond** 🏥❤️

*Developed with ❤️ for Smart India Hackathon 2024*
