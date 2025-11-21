import { DataSource } from 'typeorm';
import { User } from '../../src/entities/user.entity';
import * as bcrypt from 'bcryptjs';

const createAdminUser = async () => {
  try {
    const dataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST || '34.63.123.70',
      port: parseInt(process.env.DB_PORT || '5432'),
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'nd&%Pb+GhH*\85fM',
      database: process.env.DB_NAME || 'airquality',
      entities: [__dirname + '/../../src/entities/*.entity{.ts,.js}'],
      synchronize: false,
    });

    await dataSource.initialize();
    console.log('🔌 Connected to database');

    const userRepository = dataSource.getRepository(User);

    // Check if admin user already exists
    const existingAdmin = await userRepository.findOne({
      where: { email: 'admin@airquality.com' },
    });

    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash('admin123', 10);

      const adminUser = userRepository.create({
        fullName: 'System Administrator',
        email: 'admin@airquality.com',
        password: hashedPassword,
        phone: '+1234567890',
      });

      await userRepository.save(adminUser);
      console.log('✅ Admin user created successfully');
      console.log('📧 Email: admin@airquality.com');
      console.log('🔑 Password: admin123');
    } else {
      console.log('ℹ️  Admin user already exists');
      console.log('📧 Email: admin@airquality.com');
      console.log('🔑 Password: admin123');
    }

    await dataSource.destroy();
    console.log('🔌 Database connection closed');
  } catch (error) {
    console.error('❌ Error creating admin user:', error);
    process.exit(1);
  }
};

// Execute the function if this file is run directly
if (require.main === module) {
  void createAdminUser();
}

export { createAdminUser };