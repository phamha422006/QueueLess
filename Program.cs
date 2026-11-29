using QueueLess.Api.Services;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using QueueLess.Api.Data;
using QueueLess.Api.Models;


var builder = WebApplication.CreateBuilder(args);

// Đăng ký OpenAPI và Controllers
builder.Services.AddOpenApi();
builder.Services.AddControllers();

// Đăng ký dịch vụ xử lý múi giờ Việt Nam.
builder.Services.AddSingleton<VietnamTimeService>();

// Kết nối SQL Server
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")));

// Cấu hình ASP.NET Core Identity
builder.Services
    .AddIdentityCore<ApplicationUser>(options =>
    {
        options.User.RequireUniqueEmail = true;

        // Quy định mật khẩu
        options.Password.RequiredLength = 8;
        options.Password.RequireDigit = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireNonAlphanumeric = false;
    })
    .AddRoles<IdentityRole<int>>()
    .AddEntityFrameworkStores<AppDbContext>();

// Đọc cấu hình JWT từ appsettings.json
var jwtSettings = builder.Configuration.GetSection("Jwt");
var secretKey = jwtSettings["Key"]
    ?? throw new InvalidOperationException("JWT Key chưa được cấu hình.");

var signingKey = new SymmetricSecurityKey(
    Encoding.UTF8.GetBytes(secretKey));

// Cấu hình xác thực JWT Bearer
builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme =
            JwtBearerDefaults.AuthenticationScheme;

        options.DefaultChallengeScheme =
            JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtSettings["Issuer"],

            ValidateAudience = true,
            ValidAudience = jwtSettings["Audience"],

            ValidateLifetime = true,

            ValidateIssuerSigningKey = true,
            IssuerSigningKey = signingKey,

            // Kiểm tra thời hạn token
            ClockSkew = TimeSpan.Zero
        };
    });

// Đăng ký dịch vụ tạo JWT
builder.Services.AddScoped<JwtService>();

// Đăng ký Authorization (phân quyền)
builder.Services.AddAuthorization();

var app = builder.Build();

// Cho phép truy cập trang mặc định index.html
app.UseDefaultFiles();

// Cho phép ASP.NET Core phục vụ HTML, CSS, JavaScript và hình ảnh
app.UseStaticFiles();

// OpenAPI chỉ bật trong môi trường Development
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapGet("/", () => "QueueLess API is running");

app.MapGet("/api/health", () => new
{
    status = "Healthy"
});

app.MapGet("/api/health/database", async (AppDbContext db) =>
{
    var connected = await db.Database.CanConnectAsync();

    return Results.Ok(new
    {
        database = db.Database.GetDbConnection().Database,
        status = connected ? "Connected" : "Disconnected"
    });
});

// Middleware xác thực và phân quyền
// Authentication phải đứng trước Authorization
app.UseAuthentication();
app.UseAuthorization();

// Đăng ký các Controller
app.MapControllers();

// Khởi tạo các vai trò và tài khoản Admin
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;

    var roleManager = services.GetRequiredService<
        RoleManager<IdentityRole<int>>>();

    var userManager = services.GetRequiredService<
        UserManager<ApplicationUser>>();

    var configuration = services.GetRequiredService<
        IConfiguration>();

    // Các vai trò được sử dụng trong QueueLess
    string[] roles =
    {
        "Admin",
        "Customer",
        "Staff"
    };

    // Tạo các vai trò nếu chưa tồn tại
    foreach (var role in roles)
    {
        if (!await roleManager.RoleExistsAsync(role))
        {
            var result = await roleManager.CreateAsync(
                new IdentityRole<int>(role));

            if (!result.Succeeded)
            {
                var errors = string.Join(
                    "; ",
                    result.Errors.Select(e => e.Description));

                throw new Exception(
                    $"Không thể tạo vai trò {role}: {errors}");
            }
        }
    }

    // Tên vai trò quản trị
    const string adminRole = "Admin";

    // Đọc thông tin Admin từ User Secrets
    var adminEmail = configuration["AdminAccount:Email"];
    var adminPassword = configuration["AdminAccount:Password"];

    if (string.IsNullOrWhiteSpace(adminEmail) ||
        string.IsNullOrWhiteSpace(adminPassword))
    {
        throw new InvalidOperationException(
            "Chưa cấu hình AdminAccount trong User Secrets.");
    }

    // Kiểm tra tài khoản Admin đã tồn tại chưa
    var adminUser = await userManager.FindByEmailAsync(adminEmail);

    // Nếu chưa tồn tại thì tạo tài khoản mới
    if (adminUser == null)
    {
        adminUser = new ApplicationUser
        {
            UserName = adminEmail,
            Email = adminEmail,
            FullName = "QueueLess Administrator",
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        var createResult = await userManager.CreateAsync(
            adminUser,
            adminPassword);

        if (!createResult.Succeeded)
        {
            var errors = string.Join(
                "; ",
                createResult.Errors.Select(e => e.Description));

            throw new Exception(
                $"Không thể tạo tài khoản Admin: {errors}");
        }
    }

    // Gán role Admin nếu tài khoản chưa có
    if (!await userManager.IsInRoleAsync(adminUser, adminRole))
    {
        var addRoleResult = await userManager.AddToRoleAsync(
            adminUser,
            adminRole);

        if (!addRoleResult.Succeeded)
        {
            var errors = string.Join(
                "; ",
                addRoleResult.Errors.Select(e => e.Description));

            throw new Exception(
                $"Không thể gán vai trò Admin: {errors}");
        }
    }

    Console.WriteLine(
        "QueueLess roles and Admin initialization completed.");
}

app.Run();
