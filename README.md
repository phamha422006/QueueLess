# QueueLess – Online Appointment Booking System

QueueLess is a personal full-stack project designed to simplify appointment booking for service-based businesses.

Customers can browse available services, check available time slots, and book appointments online. Staff members can manage assigned appointments, while administrators manage services, staff members, and system operations.

The project focuses on building a practical appointment booking system using ASP.NET Core, SQL Server, and a lightweight web frontend.

## Technologies

| Category | Technology |
|---|---|
| Backend | ASP.NET Core Web API (.NET 10) |
| Database | Microsoft SQL Server |
| ORM | Entity Framework Core |
| Authentication | ASP.NET Core Identity |
| Authorization | JWT Bearer Authentication, Role-Based Authorization |
| Frontend | HTML, CSS, JavaScript |
| API Communication | JavaScript Fetch API |
| Version Control | Git & GitHub |

## Current Features

### Authentication & Authorization
- User registration and login.
- JWT-based authentication.
- Role-based authorization with three roles: Customer, Staff, and Admin.
- Admin account initialization using User Secrets.

### Service Management
- View available services.
- Create, update, and deactivate services.
- Soft delete to preserve existing service data.

### Staff Management
- Create and manage staff accounts.
- View staff information.
- Update staff information.
- Activate and deactivate staff accounts.

### Staff Schedule Management
- Create and update staff working schedules.
- Configure working days and time ranges.
- Activate and deactivate schedules.
- Validate schedule conflicts.

### Appointment Management
- Customers can create appointments.
- Customers can cancel their own pending appointments.
- Staff members can confirm or reject assigned pending appointments.
- Administrators can manage appointment statuses.
- Prevent conflicting appointments.
- Validate available time slots.
- Handle Vietnam local time and UTC conversion.

### Frontend
- Login and registration pages.
- Role-based dashboards for Admin, Staff, and Customer.
- Admin service management interface.
- Appointment management interface.

## Database Design

The main database entities include:

- **ApplicationUsers:** User accounts and identity information.
- **Services:** Services available for booking.
- **StaffSchedules:** Staff working days and hours.
- **Appointments:** Customer appointments and their statuses.

ASP.NET Core Identity also provides supporting tables for user authentication and role management.

Database schema changes are managed using Entity Framework Core Code-First Migrations.

## Project Structure

```text
QueueLess.Api/
├── Controllers/
│   ├── AppointmentsController.cs
│   ├── AuthController.cs
│   ├── AvailableSlotsController.cs
│   ├── ServicesController.cs
│   ├── StaffController.cs
│   └── StaffScheduleController.cs
├── Data/
│   └── AppDbContext.cs
├── DTOs/
│   ├── Appointments/
│   ├── Auth/
│   ├── Staff/
│   └── StaffSchedule/
├── Models/
├── Migrations/
├── Services/
│   ├── JwtService.cs
│   └── VietnamTimeService.cs
├── wwwroot/
│   ├── css/
│   ├── js/
│   ├── pages/
│   ├── index.html
│   ├── login.html
│   └── register.html
├── Program.cs
├── QueueLess.Api.csproj
├── appsettings.json
└── README.md
```

## Getting Started

### Prerequisites

- .NET 10 SDK
- Microsoft SQL Server
- Visual Studio or Visual Studio Code
- Entity Framework Core CLI

### 1. Clone the Repository

```bash
git clone https://github.com/phamha422006/QueueLess.git
cd QueueLess.Api
```

### 2. Configure the Database

Update the `DefaultConnection` connection string in `appsettings.json` to match your local SQL Server instance.

Example:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=YOUR_SERVER;Database=QueueLessDB;Integrated Security=True;TrustServerCertificate=True"
  }
}
```

### 3. Configure User Secrets

QueueLess uses User Secrets to store sensitive configuration values such as the JWT signing key and Admin account credentials.

Initialize User Secrets if necessary:

```bash
dotnet user-secrets init
```

Configure the required values:

```bash
dotnet user-secrets set "Jwt:Key" "YOUR_LONG_RANDOM_SECRET_KEY"
dotnet user-secrets set "AdminAccount:Email" "admin@example.com"
dotnet user-secrets set "AdminAccount:Password" "YOUR_ADMIN_PASSWORD"
```

Do not commit secrets or real credentials to GitHub.

### 4. Apply Database Migrations

```bash
dotnet ef database update
```

### 5. Run the Application

```bash
dotnet run
```

The application runs locally at:

```text
http://localhost:5186
```

The frontend is served by ASP.NET Core from the `wwwroot` directory.

During development, the OpenAPI document is available at:

```text
http://localhost:5186/openapi/v1.json
```

## Project Status

QueueLess is currently under active development.

The core backend features, authentication, service management, staff management APIs, appointment handling, and initial frontend interfaces have been implemented.

Further development will focus on completing frontend workflows, improving user experience, testing, and refining the overall system.

## Future Improvements

- Complete staff management frontend.
- Complete customer appointment booking workflow.
- Improve dashboard UI and responsiveness.
- Add comprehensive validation and error handling.
- Add automated unit and integration tests.
- Improve deployment and production configuration.

## Author

Developed as a personal project to strengthen practical skills in .NET Full-Stack Development, RESTful API design, database management, authentication, and frontend integration.