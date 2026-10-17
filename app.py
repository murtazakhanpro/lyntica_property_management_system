import streamlit as st

# Set page configuration
st.set_page_config(page_title="LYNTICA Management System", page_icon="🏢", layout="centered")

# Initialize session state for login
if "logged_in" not in st.session_state:
    st.session_state.logged_in = False

# 1. Login System Panel
if not st.session_state.logged_in:
    st.title("🔑 LYNTICA Login System")
    
    with st.form("login_form"):
        username = st.text_input("Username")
        password = st.text_input("Password", type="password")
        login_button = st.form_submit_button("Access System")
        
        if login_button:
            if username == "admin" and password == "123":
                st.session_state.logged_in = True
                st.success("[✔️] Access Granted!")
                st.rerun()
            else:
                st.error("[❌] Access Denied: Wrong Credentials. Please Try Again")

# 2. Main System Interface
else:
    # Sidebar Logout option
    st.sidebar.title("🏢 Navigation")
    if st.sidebar.button("Log Out"):
        st.session_state.logged_in = False
        st.rerun()

    st.title("🏢 LYNTICA Management System")
    st.subheader("Generate Monthly Tenant Invoices")

    # Layout using Tabs or clear columns
    with st.form("invoice_form"):
        st.write("### 🛏️ Step 1: Floor & Security Setup")
        
        floor = st.selectbox("Please Enter Your Floor:", ["Ground Floor (g)", "1st Floor (1)", "2nd Floor (2)"])
        
        # Determine rent based on selection
        if "Ground" in floor:
            rent = 13500
        elif "1st" in floor:
            rent = 14000
        else:
            rent = 15000

        col1, col2 = st.columns(2)
        with col1:
            sec_dep_status = st.radio("Security Deposit Status:", ["Paid", "Pending"])
        with col2:
            security_deposit = st.number_input("Security Deposit Amount (PKR):", min_value=0.0, step=500.0)

        st.markdown("---")
        st.write("### 👤 Step 2: Tenant & Month Details")
        
        tenant_name = st.text_input("Please Enter Tenant Name:")
        contact = st.text_input("Kindly Enter Contact Number:")
        month = st.text_input("Kindly enter the month (e.g., October):")

        st.markdown("---")
        st.write("### ⚡ Step 3: Utility Bills & Balances")
        
        col3, col4 = st.columns(2)
        with col3:
            k_electric_input = st.text_input("Enter Electric Bill Amount (Leave empty if not generated):")
        with col4:
            sui_gas_input = st.text_input("Enter Sui Gas Bill Amount (Leave empty if not generated):")
            
        prev_balance = st.number_input("Enter any previous pending balance (or 0):", min_value=0.0, step=10.0)

        st.markdown("---")
        st.write("### 💵 Step 4: Payment Summary")
        
        # Pre-calculate values for bill streams
        if k_electric_input.strip() == "":
            k_electric = 0.0
            status_electric = "Bill Not Generated Yet!"
        else:
            k_electric = float(k_electric_input)
            status_electric = "Generated"

        if sui_gas_input.strip() == "":
            sui_gas = 0.0
            status_gas = "Bill Not Generated Yet!"
        else:
            sui_gas = float(sui_gas_input)
            status_gas = "Generated"

        total_payable_amount = rent + k_electric + sui_gas + prev_balance + security_deposit
        st.info(f"**Total Amount Due: PKR {total_payable_amount:,.2f}**")
        
        cash_received = st.number_input("Enter cash received from tenant:", min_value=0.0, step=500.0)

        # Form submission trigger
        submit_invoice = st.form_submit_button("📋 Generate Final Invoice")

    # 3. Invoice Calculation & Display Logic
    if submit_invoice:
        if not tenant_name or not month:
            st.error("Please fill out the Tenant Name and Month fields to generate an invoice.")
        else:
            new_balance = total_payable_amount - cash_received
            
            if new_balance > 0:
                status = f"PARTIAL PAID (Remaining: {new_balance})"
            elif new_balance < 0:
                status = f"ADVANCE PAID (Credit: {abs(new_balance)})"
            else:
                status = "FULL PAID"

            # Create clean plaintext version without indentation formatting for copy-pasting to WhatsApp
            invoice_text = f"""========================================================
LYNTICA BILL GENERATION SYSTEM
========================================================
Tenant:           {tenant_name.upper()}
Contact:          {contact}
Month:            {month.capitalize()}
--------------------------------------------------------
{month.capitalize()} Rent:               {rent}
Electricity Bill:    {k_electric}        {status_electric}
Sui-Gas Bill:        {sui_gas}           {status_gas}
Previous Arrears:    {prev_balance}
Security Deposit:    {security_deposit}  {sec_dep_status}
--------------------------------------------------------
TOTAL DUE:           {total_payable_amount}
CASH RECEIVED:       {cash_received}
--------------------------------------------------------
PAYMENT STATUS:      {status}
NEXT MONTH BALANCE:  {new_balance}

===== Thank You for Choosing Lyntica =====
========================================================\n"""

            st.success("🎉 Invoice Generated Successfully!")
            
            # Displaying the Invoice inside the app
            st.write("### 📱 Preview & WhatsApp Copy Box")
            st.code(invoice_text, language="text")
            
            st.caption("💡 Click the copy button in the top-right corner of the box above to easily paste it into WhatsApp without spacing errors.")
