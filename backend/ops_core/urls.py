from django.urls import path
from . import views

urlpatterns = [
    # Auth (Unified Single Login)
    path('auth/login', views.api_login, name='api_login'),
    path('auth/me', views.api_me, name='api_me'),
    path('auth/profile', views.api_profile, name='api_profile'),
    path('user/profile', views.api_profile, name='api_user_profile'),
    path('auth/forgot-password/send-otp', views.api_forgot_password_send_otp, name='api_forgot_password_send_otp'),
    path('auth/forgot-password/verify-otp', views.api_forgot_password_verify_otp, name='api_forgot_password_verify_otp'),
    path('auth/forgot-password/reset', views.api_forgot_password_reset, name='api_forgot_password_reset'),

    # Superadmin Department Manager Appointments
    path('admin/managers', views.api_admin_managers, name='api_admin_managers'),
    path('admin/managers/assign', views.api_admin_assign_manager, name='api_admin_assign_manager'),
    path('admin/managers/remove', views.api_admin_remove_manager, name='api_admin_remove_manager'),

    # Admin endpoints
    path('admin/dashboard', views.api_admin_dashboard, name='api_admin_dashboard'),
    path('admin/departments', views.api_admin_departments, name='api_admin_departments'),
    path('admin/departments/<int:pk>', views.api_admin_department_detail, name='api_admin_department_detail'),
    path('admin/department-matrix', views.api_admin_department_matrix, name='api_admin_department_matrix'),
    path('admin/employees', views.api_admin_employees, name='api_admin_employees'),
    path('admin/employees/<int:pk>', views.api_admin_employee_detail, name='api_admin_employee_detail'),
    path('admin/employees/<int:pk>/toggle-admin', views.api_admin_toggle_admin_role, name='api_admin_toggle_admin_role'),
    path('admin/roles', views.api_admin_roles, name='api_admin_roles'),
    path('admin/tasks', views.api_admin_tasks, name='api_admin_tasks'),
    path('admin/tasks/export', views.api_admin_tasks_export, name='api_admin_tasks_export'),
    path('admin/tasks/import', views.api_admin_tasks_import, name='api_admin_tasks_import'),
    path('admin/tasks/<int:pk>', views.api_admin_task_detail, name='api_admin_task_detail'),

    # Assigned Tasks (Superadmin, Manager, Employee)
    path('tracker/assigned-tasks', views.api_assigned_tasks, name='api_assigned_tasks'),
    path('tracker/assigned-tasks/create', views.api_create_assigned_task, name='api_create_assigned_task'),
    path('tracker/assigned-tasks/<int:pk>/status', views.api_update_assigned_task_status, name='api_update_assigned_task_status'),
    path('tracker/assigned-tasks/<int:pk>/delete', views.api_delete_task, name='api_delete_assigned_task'),

    # Task Workflow Extensions, Delay Explanations, Reviews & Deletion
    path('tasks/<int:pk>/extend-deadline', views.api_task_extend_deadline, name='api_task_extend_deadline'),
    path('tasks/<int:pk>/explain-delay', views.api_task_explain_delay, name='api_task_explain_delay'),
    path('tasks/<int:pk>/review-delay', views.api_task_review_delay, name='api_task_review_delay'),
    path('tasks/<int:pk>/delete', views.api_delete_task, name='api_delete_task'),

    # In-App Notifications & Performance Points
    path('notifications', views.api_get_notifications, name='api_get_notifications'),
    path('notifications/<int:pk>/read', views.api_mark_notification_read, name='api_mark_notification_read'),
    path('notifications/mark-all-read', views.api_mark_all_notifications_read, name='api_mark_all_notifications_read'),
    path('user/points', views.api_get_user_points, name='api_get_user_points'),

    # Daily Work Tracker Endpoints (BRD Feature Set)
    path('tracker/daily', views.api_tracker_get, name='api_tracker_get'),
    path('tracker/daily/save', views.api_tracker_save, name='api_tracker_save'),
    path('tracker/daily/request-unlock', views.api_tracker_request_unlock, name='api_tracker_request_unlock'),
    path('tracker/admin/list', views.api_admin_tracker_list, name='api_admin_tracker_list'),
    path('tracker/admin/review', views.api_admin_tracker_review, name='api_admin_tracker_review'),
    path('tracker/admin/unlock-requests', views.api_admin_tracker_unlock_requests, name='api_admin_tracker_unlock_requests'),
    path('tracker/admin/unlock-decision', views.api_admin_tracker_unlock_decision, name='api_admin_tracker_unlock_decision'),
    path('tracker/export', views.api_tracker_export, name='api_tracker_export'),

    # Employee endpoints
    path('employee/dashboard', views.api_employee_dashboard, name='api_employee_dashboard'),
    path('employee/tasks', views.api_employee_tasks, name='api_employee_tasks'),
    path('employee/tasks/<int:pk>/status', views.api_employee_update_task_status, name='api_employee_update_task_status'),
    path('employee/work-logs', views.api_employee_work_logs, name='api_employee_work_logs'),
    path('employee/my-role', views.api_employee_my_role, name='api_employee_my_role'),

    # Attendance & Live Timer endpoints
    path('attendance/today', views.api_attendance_today, name='api_attendance_today'),
    path('attendance/check-in', views.api_attendance_check_in, name='api_attendance_check_in'),
    path('attendance/check-out', views.api_attendance_check_out, name='api_attendance_check_out'),
    path('attendance/history', views.api_attendance_history, name='api_attendance_history'),

    # Digital Marketing endpoints
    path('dm/ghost-posts', views.api_dm_ghost_posts, name='api_dm_ghost_posts'),
    path('dm/newsletter-blast', views.api_dm_newsletter_blast, name='api_dm_newsletter_blast'),

    # IA (Institutional Stock Research & Recommendations Performance) endpoints
    path('ia/search-stocks', views.api_ia_search_stocks, name='api_ia_search_stocks'),
    path('ia/fetch-stock-data', views.api_ia_fetch_stock_data, name='api_ia_fetch_stock_data'),
    path('ia/stock-chart', views.api_ia_stock_chart, name='api_ia_stock_chart'),
    path('ia/recommendations', views.api_stock_recommendations_list, name='api_stock_recommendations_list'),
    path('ia/recommendations/create', views.api_stock_recommendation_create, name='api_stock_recommendation_create'),
    path('ia/recommendations/<int:pk>/update', views.api_stock_recommendation_update, name='api_stock_recommendation_update'),
    path('ia/recommendations/<int:pk>/delete', views.api_stock_recommendation_delete, name='api_stock_recommendation_delete'),
    path('ia/recommendations/calculate', views.api_stock_recommendations_calculate, name='api_stock_recommendations_calculate'),
    path('ia/recommendations/refresh-prices', views.api_stock_recommendations_refresh_prices, name='api_stock_recommendations_refresh_prices'),
    path('ia/recommendations/sync-from-reports', views.api_stock_recommendations_sync_from_reports, name='api_stock_recommendations_sync_from_reports'),
    path('ia/recommendations/bulk-import', views.api_stock_recommendations_bulk_import, name='api_stock_recommendations_bulk_import'),
    path('ia/recommendations/export', views.api_stock_recommendations_export, name='api_stock_recommendations_export'),

    # IA (Equity Research Reports Database Storage & History) endpoints
    path('ia/reports', views.api_equity_reports_list, name='api_equity_reports_list'),
    path('ia/reports/save', views.api_equity_report_save, name='api_equity_report_save'),
    path('ia/reports/bulk-import', views.api_equity_reports_bulk_import, name='api_equity_reports_bulk_import'),
    path('ia/reports/<int:pk>', views.api_equity_report_detail, name='api_equity_report_detail'),
    path('ia/reports/<int:pk>/delete', views.api_equity_report_delete, name='api_equity_report_delete'),

    # IA Portfolio Data Management (Ongoing Equity Research Group Tracker)
    path('ia/portfolio', views.api_portfolio_list, name='api_portfolio_list'),
    path('ia/portfolio/create', views.api_portfolio_create, name='api_portfolio_create'),
    path('ia/portfolio/<int:pk>/update', views.api_portfolio_update, name='api_portfolio_update'),
    path('ia/portfolio/<int:pk>/delete', views.api_portfolio_delete, name='api_portfolio_delete'),
    path('ia/portfolio/refresh-prices', views.api_portfolio_refresh_prices, name='api_portfolio_refresh_prices'),
    path('ia/portfolio/columns', views.api_portfolio_columns, name='api_portfolio_columns'),
    path('ia/portfolio/import', views.api_portfolio_import, name='api_portfolio_import'),
    path('ia/portfolio/export', views.api_portfolio_export, name='api_portfolio_export'),

    # PORTSCAN 360: Price Alert System (10/15/20/25%)
    path('ia/alerts/config', views.api_ia_alert_config, name='api_ia_alert_config'),
    path('ia/alerts/run-check', views.api_ia_alerts_run_check, name='api_ia_alerts_run_check'),
    path('ia/alerts', views.api_ia_alerts_list, name='api_ia_alerts_list'),
    path('ia/alerts/<int:pk>/review', views.api_ia_alert_review, name='api_ia_alert_review'),

    # IA Client Folders & Portfolio Analysis Report Generator
    path('ia/clients/folders', views.api_ia_client_folders_list, name='api_ia_client_folders_list'),
    path('ia/clients/folders/create', views.api_ia_client_folder_create, name='api_ia_client_folder_create'),
    path('ia/clients/folders/<int:pk>/delete', views.api_ia_client_folder_delete, name='api_ia_client_folder_delete'),
    path('ia/clients/folders/<int:pk>/files', views.api_ia_client_folder_files, name='api_ia_client_folder_files'),
    path('ia/clients/folders/<int:pk>/files/upload', views.api_ia_client_file_upload, name='api_ia_client_file_upload'),
    path('ia/clients/files/<int:pk>/download', views.api_ia_client_file_download, name='api_ia_client_file_download'),
    path('ia/clients/files/<int:pk>/delete', views.api_ia_client_file_delete, name='api_ia_client_file_delete'),
    path('ia/portfolio-report/parse-excel', views.api_ia_portfolio_report_parse_excel, name='api_ia_portfolio_report_parse_excel'),
    path('ia/portfolio-report/parse-pdf', views.api_ia_portfolio_report_parse_pdf, name='api_ia_portfolio_report_parse_pdf'),
    path('ia/portfolio-report/save', views.api_ia_portfolio_report_save, name='api_ia_portfolio_report_save'),
]

