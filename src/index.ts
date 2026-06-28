import app from "./app";
import { connectDB } from "./db/postgres";

const PORT = process.env.PORT! || 8001;

await connectDB()
    .then(() => {
        app.listen(PORT, () => {
            try {
                console.log(`✅ App Listen on PORT http://localhost/${PORT}`);
            } catch (error: any) {
                console.log(`❌ Internal Server Error ${error}`);
            }
        });
    })
    .catch((err: any) => {
        console.error("❌ PostgreSQL Database connection Error", err);
        process.exit(1);
    });
