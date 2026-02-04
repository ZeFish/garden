export async function GET() {
    return new Response(JSON.stringify({
        "appspecific": {
            "com.chrome.devtools": {
                "authorized": true
            }
        }
    }), {
        headers: {
            "Content-Type": "application/json"
        }
    });
}
